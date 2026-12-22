import type { LiveOptions, Scenario } from './model';

const MAX_STARTS = 5;
const MAX_NODES = 24;
const MAX_HOPS = 4;
const MAX_PAGES = 3;
const MAX_LOOKUPS = 48; // Include inaccessible targets in the request budget.
const KEY = /^[A-Z][A-Z0-9_]*-[1-9]\d*$/;
const NUMERIC = /^[1-9]\d*$/;

// Jira REST already supplies titles. Some live Graph schemas reject JiraWorkItem.title.
const QUERY = `query killSwitch_downstream($id: ID!, $after: String) {
  jiraWorkItemHierarchy(id: $id, first: 24, after: $after) {
    edges { node { ... on JiraWorkItem { id } } }
    pageInfo { hasNextPage endCursor }
  }
}`;

type Target = { id: string; key?: string } | { id?: undefined; key: string };
type Issue = {
  id: string;
  key: string;
  summary: string;
  expected: Target[];
};
type Page = {
  edges?: { node?: { id?: string } }[];
  pageInfo?: { hasNextPage?: boolean; endCursor?: string | null };
};

// Provider details are classification inputs only. Return fixed text even for validation errors.
function graphReason(error: unknown): string | undefined {
  const e = error as {
    message?: unknown; status?: unknown; statusCode?: unknown; code?: unknown;
    extensions?: { code?: unknown; classification?: unknown; statusCode?: unknown; http?: { status?: unknown } };
  };
  const ext = e?.extensions;
  const hint = [e?.code, e?.status, e?.statusCode, ext?.code, ext?.classification,
    ext?.statusCode, ext?.http?.status, typeof error === 'string' ? error : e?.message]
    .filter(v => typeof v === 'string' || typeof v === 'number')
    .join(' ').replace(/[_-]/g, ' ');
  if (/\b429\b|rate\s*limit|too many requests|throttl/i.test(hint)) {
    return 'Graph rate limit reached. Wait before retrying.';
  }
  if (/validation|graphql parse|syntax error|cannot query field|unknown (argument|type|field)|field\s*undefined|type\s*mismatch|used in position expecting type/i.test(hint)) {
    return 'GraphQL validation failed. Check query fields and variable types against the curated schema.';
  }
  if (/\b(401|403)\b|forbidden|unauth|not authori[sz]ed|access\s*denied|permission|scope/i.test(hint)) {
    return 'Graph access denied. Check Forge scopes and user permissions.';
  }
}

function parseIssue(raw: unknown): Issue | undefined {
  const issue = raw as {
    id?: string;
    key?: string;
    fields?: {
      summary?: string;
      issuelinks?: {
        type?: { name?: string; outward?: string };
        outwardIssue?: { id?: string; key?: string };
      }[];
    };
  };
  const fields = issue?.fields;
  if (typeof issue?.id !== 'string' || !NUMERIC.test(issue.id) ||
      typeof issue.key !== 'string' || !KEY.test(issue.key) ||
      typeof fields?.summary !== 'string' || !fields.summary.trim()) return;

  // Only an explicit outward Blocks link establishes direction.
  const expected = Array.isArray(fields.issuelinks) ? fields.issuelinks.flatMap<Target>(link => {
    const target = link?.outwardIssue;
    const blocks = [link?.type?.name, link?.type?.outward].some(
      label => typeof label === 'string' && label.toLowerCase() === 'blocks'
    );
    if (!blocks || !target) return [];
    const key = typeof target.key === 'string' && KEY.test(target.key) ? target.key : undefined;
    if (target.id == null) return key ? [{ key }] : [];
    return typeof target.id === 'string' && NUMERIC.test(target.id) ? [{ id: target.id, key }] : [];
  }) : [];
  return { id: issue.id, key: issue.key, summary: fields.summary, expected };
}

const FORGE_ERROR = 'Open Kill Switch inside Jira to load live issues. Check Forge access and try again.';

export async function loadLive(keys: string[], options: LiveOptions = {}): Promise<Scenario> {
  const { signal, onProgress } = options;
  const jiraOnly = options.mode === 'jira';
  const warnings = new Set<string>();
  const warn = (message: string) => warnings.add(message);
  const deadline = Date.now() + 90_000;

  // Forge RPCs cannot be cancelled once sent. Stop waiting and schedule no more.
  function checkAbort() {
    if (signal?.aborted) throw new DOMException('Live load cancelled.', 'AbortError');
  }
  async function read<T>(request: () => Promise<T>): Promise<T | undefined> {
    checkAbort();
    const remaining = deadline - Date.now();
    if (remaining <= 0) throw new Error('Live load timed out. Try fewer starting issues.');
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancel: () => void = () => {};
    const stop = new Promise<never>((_, reject) => {
      cancel = () => reject(new DOMException('Live load cancelled.', 'AbortError'));
      signal?.addEventListener('abort', cancel, { once: true });
      timer = setTimeout(() => reject(new Error('Live load timed out. Retry in Jira.')), Math.min(remaining, 15_000));
    });
    try {
      return await Promise.race([Promise.resolve().then(request).catch(() => undefined), stop]);
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener('abort', cancel);
      checkAbort();
    }
  }

  checkAbort();
  const starts = [...new Set(keys.map(key => key.trim().toUpperCase()).filter(Boolean))];
  if (!starts.length || starts.some(key => !KEY.test(key))) {
    throw new Error('Enter Jira issue keys such as PROJ-123.');
  }
  if (starts.length > MAX_STARTS) warn(`Only the first ${MAX_STARTS} distinct starting keys were used.`);
  if (typeof window !== 'undefined' && window.self === window.top) throw new Error(FORGE_ERROR);

  onProgress?.('Connecting to Jira…');
  const bridge = await read(() => import('@forge/bridge'));
  if (!bridge) throw new Error(FORGE_ERROR);
  const { requestJira, requestTeamworkGraph } = bridge;
  const context = await read(() => bridge.view.getContext());
  const cloud = context?.cloudId;
  if (!cloud || !/^[\w-]+$/.test(cloud)) throw new Error(FORGE_ERROR);
  const prefix = `ari:cloud:jira:${cloud}:issue/`;

  const queue: { issue: Issue; depth: number }[] = [];
  const known = new Map<string, Issue>();
  const queued = new Set<string>();
  const failed = new Set<string>();
  const links: Scenario['links'] = [];
  let lookups = 0;

  async function resolve(ref: string, depth: number): Promise<Issue | undefined> {
    const cached = known.get(ref);
    if (cached && (queued.has(cached.id) || queue.length < MAX_NODES)) return cached;
    if (failed.has(ref)) return;
    if (queue.length >= MAX_NODES || lookups >= MAX_LOOKUPS) {
      warn(`Partial results. Reached the limit of ${MAX_NODES} issues or ${MAX_LOOKUPS} Jira lookups.`);
      return;
    }
    lookups++;
    onProgress?.(depth ? `Reading downstream issue at hop ${depth}…` : `Reading ${ref}…`);
    const issue = await read(async () => {
      const response = await requestJira(`/rest/api/3/issue/${ref}?fields=summary,issuelinks`, { method: 'GET' });
      return response.ok ? parseIssue(await response.json()) : undefined;
    });
    if (!issue || (depth && issue.id !== ref && issue.key !== ref) || (known.has(issue.key) && known.get(issue.key)?.id !== issue.id)) {
      failed.add(ref);
      warn(`Could not read ${depth ? 'a downstream issue' : ref} in Jira. Check issue access and permissions.`);
      return;
    }
    const existing = known.get(issue.id);
    if (existing) {
      if (existing.key !== issue.key) {
        warn('Inconsistent Jira issue keys. Refresh and try again.');
        return;
      }
      return existing;
    }
    known.set(issue.id, issue);
    known.set(issue.key, issue);
    return issue;
  }

  function enqueue(issue: Issue, depth: number) {
    if (queued.has(issue.id)) return;
    queued.add(issue.id);
    queue.push({ issue, depth });
  }

  async function graphNeighbors(issue: Issue) {
    const targets = new Set<string>();
    const cursors = new Set<string>();
    let after: string | null = null;
    for (let page = 1; page <= MAX_PAGES; page++) {
      onProgress?.(`Checking Teamwork Graph for ${issue.key} (page ${page})…`);
      let bridgeFailure: string | undefined;
      const result = await read(async () => {
        try {
          return await requestTeamworkGraph(QUERY, { id: prefix + issue.id, after });
        } catch (error) {
          bridgeFailure = 'Forge bridge request failed. ' + (graphReason(error) ?? 'Reload Jira and retry.');
        }
      });
      const connection = result?.data?.jiraWorkItemHierarchy as Page | null | undefined;
      const errors = Array.isArray(result?.errors) ? result.errors : [];
      const reason = errors.length
        ? errors.map(graphReason).find(Boolean) ?? 'GraphQL returned an error. Retry in Jira.'
        : undefined;
      if (!Array.isArray(connection?.edges)) {
        const detail = bridgeFailure ?? reason ?? (result === null || result?.data === null || connection === null
          ? 'Graph returned a null result. Check issue access and indexing.'
          : 'Malformed Graph data. Expected a hierarchy with an edges array.');
        warn(`Teamwork Graph failed for ${issue.key}. ${detail}`);
        break;
      }
      if (reason) warn(`Teamwork Graph returned partial results for ${issue.key}. ${reason}`);
      for (const edge of connection.edges) {
        const ari = edge?.node?.id;
        const id = typeof ari === 'string' && ari.startsWith(prefix) ? ari.slice(prefix.length) : '';
        if (!NUMERIC.test(id)) {
          warn(`Skipped an invalid or different-site Graph result for ${issue.key}.`);
          continue;
        }
        targets.add(id);
      }
      const info = connection.pageInfo;
      if (info?.hasNextPage === false) break;
      const cursor = info?.endCursor;
      if (info?.hasNextPage !== true || typeof cursor !== 'string' || !cursor || cursors.has(cursor)) {
        warn(`Incomplete pagination for ${issue.key}. Some Graph links may be missing.`);
        break;
      }
      if (page === MAX_PAGES) {
        warn(`Truncated Graph results for ${issue.key} at ${MAX_PAGES} pages.`);
        break;
      }
      cursors.add(cursor);
      after = cursor;
    }
    return targets;
  }

  for (const key of starts.slice(0, MAX_STARTS)) {
    const start = await resolve(key, 0);
    if (start) enqueue(start, 0);
  }
  if (!queue.length) throw new Error('Could not read any starting issues in Jira. Check keys and permissions.');

  // FIFO discovery keeps the shortest depth even for overlapping starting issues.
  for (const { issue, depth } of queue) {
    checkAbort();
    if (depth === MAX_HOPS) {
      warn(`Traversal stopped at ${MAX_HOPS} hops. Further dependencies may exist.`);
      continue;
    }
    const neighbors = jiraOnly ? undefined : await graphNeighbors(issue);
    const missing: Issue['expected'] = [];
    const linked = new Set<string>();
    for (const target of issue.expected) {
      checkAbort();
      // Never substitute a key for a mismatched ID. Key-only links need an
      // exact Jira lookup before we can compare against numeric Graph IDs.
      if (neighbors && (target.id ? !neighbors.has(target.id) : !neighbors.size)) {
        missing.push(target);
        continue;
      }
      const child = await resolve(target.id ?? target.key, depth + 1);
      if (!child) continue;
      if (neighbors && !neighbors.has(child.id)) {
        missing.push(target);
        continue;
      }
      if (linked.has(child.id)) continue;
      linked.add(child.id);
      enqueue(child, depth + 1);
      links.push({ from: issue.key, to: child.key });
    }
    if (missing.length) {
      const labels = missing.map(t => t.key).filter(k => k && KEY.test(k)).slice(0, 5);
      warn(`${issue.key}: ${missing.length} outgoing Blocks link(s) in Jira missing from Teamwork Graph${labels.length ? ' (' + labels.join(', ') + ')' : ''}. Check indexing delay, permissions or traversal limits.`);
    }
  }

  checkAbort();
  if (!links.length) {
    if (jiraOnly) {
      throw new Error(['No usable outgoing Blocks links visible in Jira.', ...warnings,
        'Check link direction and issue access, or try another starting issue.'].join(' '));
    }
    throw new Error(['No usable outgoing Blocks links confirmed by both Jira and Teamwork Graph.',
      ...warnings, 'Check link direction, Jira access and indexing, or try another starting issue.'].join(' '));
  }
  onProgress?.(`Loaded ${queue.length} Jira issues and ${links.length} Blocks links.`);
  return {
    name: 'Jira dependencies',
    source: jiraOnly ? 'jira' : 'live',
    warnings: [...warnings],
    items: queue.map(({ issue, depth }) => ({
      id: issue.key, title: issue.summary, candidate: depth === 0, cost: 0, value: 0,
    })),
    links,
  };
}
