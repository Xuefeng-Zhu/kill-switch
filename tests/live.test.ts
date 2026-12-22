import { beforeEach, expect, it, vi } from 'vitest';
import { loadLive } from '../src/live';

const api = vi.hoisted(() => ({
  view: { getContext: vi.fn() },
  requestJira: vi.fn(),
  requestTeamworkGraph: vi.fn(),
}));
vi.mock('@forge/bridge', () => api);

const ari = (id: number) => `ari:cloud:jira:site-private:issue/${id}`;
const block = (id: number) => ({
  type: { name: 'Blocks' }, outwardIssue: { id: String(id), key: `KS-${id}` },
});
function issue(id: number, links?: unknown[]) {
  return Response.json({
    id: String(id), key: `KS-${id}`,
    fields: { summary: `Summary ${id}`, issuelinks: links },
  });
}
function page(ids: (number | string)[], cursor: string | null = null) {
  return { data: { jiraWorkItemHierarchy: {
    edges: ids.map(id => ({ node: { id: typeof id === 'number' ? ari(id) : id } })),
    pageInfo: { hasNextPage: cursor !== null, endCursor: cursor },
  } } };
}
const graph = api.requestTeamworkGraph;
const jira = api.requestJira;
const graphIds = () => graph.mock.calls.map(([, variables]) => variables.id);
beforeEach(() => {
  vi.resetAllMocks();
  api.view.getContext.mockResolvedValue({ cloudId: 'site-private' });
  jira.mockImplementation(async (path: string) => issue(Number(path.match(/(\d+)\?/)![1])));
  graph.mockResolvedValue(page([]));
});

it('resolves all starts first and follows paginated forward links, shared nodes and cycles once', async () => {
  jira.mockResolvedValueOnce(issue(1, [block(3), block(4)]))
    .mockResolvedValueOnce(issue(2, [block(3)]))
    .mockResolvedValueOnce(issue(3, [block(1), block(2)]));
  graph.mockResolvedValueOnce(page([3, 3], 'next'))
    .mockResolvedValueOnce(page([3, 4]))
    .mockResolvedValueOnce(page([3]))
    .mockResolvedValueOnce(page([1, 2]));
  const onProgress = vi.fn();
  const result = await loadLive([' ks-1 ', 'KS-2', 'KS-1'], { onProgress });
  expect(result.source).toBe('live');
  expect(result.warnings).toEqual([]);
  expect(result.items).toEqual([1, 2, 3, 4].map(i => ({
    id: `KS-${i}`, title: `Summary ${i}`, cost: 0, value: 0, candidate: i <= 2,
  })));
  expect(result.links).toEqual([[1, 3], [1, 4], [2, 3], [3, 1], [3, 2]].map(([a, b]) =>
    ({ from: `KS-${a}`, to: `KS-${b}` })));
  expect(jira.mock.calls).toEqual(['KS-1', 'KS-2', '3', '4'].map(ref =>
    [`/rest/api/3/issue/${ref}?fields=summary,issuelinks`, { method: 'GET' }]));
  expect(graphIds()).toEqual([1, 1, 2, 3, 4].map(ari));
  const query = graph.mock.calls[0][0].replace(/\s/g, '');
  expect(query).toContain('querykillSwitch_downstream(');
  expect(query).not.toMatch(/kinds|title|BLOCKS/);
  expect(query).toContain('jiraWorkItemHierarchy(id:$id,first:24,after:$after)');
  expect(query).toContain('edges{node{...onJiraWorkItem{id}}}pageInfo{hasNextPageendCursor}');
  expect(graph.mock.calls[0][1]).toEqual({ id: ari(1), after: null });
  expect(graph.mock.calls[1][1]).toEqual({ id: ari(1), after: 'next' });
  expect(graph.mock.calls[2][1].after).toBeNull();
  expect(onProgress).toHaveBeenCalledWith(expect.stringContaining('4 Jira issues'));
});

it('reports missing outward links without using REST edges or following inward links', async () => {
  jira.mockResolvedValueOnce(issue(1, [
    block(2), block(3), { type: { name: 'Blocks' }, inwardIssue: { id: '4' } },
    { type: { name: 'Related' }, outwardIssue: { id: '5' } },
  ]));
  graph.mockResolvedValueOnce(page([4, 5, 6, 2]));
  const result = await loadLive(['KS-1']);
  expect(result.links).toEqual([{ from: 'KS-1', to: 'KS-2' }]);
  expect(result.warnings).toEqual([expect.stringMatching(/1 outgoing Blocks.*KS-3.*indexing.*permissions/)]);
  expect(jira).toHaveBeenCalledTimes(2);
});

it('rejects an empty graph even when Jira reports Blocks', async () => {
  jira.mockResolvedValueOnce(issue(1, [block(2)]));
  await expect(loadLive(['KS-1'])).rejects.toThrow(/No usable.*KS-2/);
  expect(jira).toHaveBeenCalledTimes(1);
});
it('explains a genuine no-links result', async () => {
  await expect(loadLive(['KS-1'])).rejects.toThrow(/No usable outgoing Blocks.*direction/);
});
it('skips other sites, invalid IDs and unresolved nodes, and sanitizes partial failures', async () => {
  jira.mockRejectedValueOnce(new Error('site-private')).mockResolvedValueOnce(issue(1, [block(2), block(3), block(9), block(10)]))
    .mockResolvedValueOnce(new Response(null, { status: 403 })).mockResolvedValueOnce(issue(3));
  graph.mockResolvedValueOnce({
    ...page([ari(10).replace('site-private', 'foreign'), ari(9) + '/extra', 2, 3]),
    errors: [{ message: 'site-private' }],
  }).mockRejectedValueOnce(new Error('site-private'));
  const result = await loadLive(['KS-9', 'KS-1']);
  expect(result.links).toEqual([{ from: 'KS-1', to: 'KS-3' }]);
  expect(jira).toHaveBeenCalledTimes(4);
  expect(result.warnings.join(' ')).toMatch(/KS-9.*partial.*different-site.*downstream.*failed/);
  expect(JSON.stringify(result)).not.toMatch(/site-private|foreign/);
});
it('rejects failed graph requests without exposing provider errors', async () => {
  graph.mockRejectedValue(new Error('site-private'));
  const load = loadLive(['KS-1']);
  await expect(load).rejects.toThrow(/Teamwork Graph failed for KS-1\. Forge bridge request failed/);
  await expect(load).rejects.not.toThrow(/site-private/);
});
const sensitive = 'https://private.invalid Bearer secret-token ari:cloud:jira:site-private:issue/98765';
it.each([
  ['validation code', { errors: [{ extensions: { code: 'GRAPHQL_VALIDATION_FAILED' }, message: sensitive }] }, 'GraphQL validation failed'],
  ['field error', { data: null, errors: [{ message: `Cannot query field "PrivateField" on type "PrivateType". ${sensitive}` }] }, 'GraphQL validation failed'],
  ['access', { errors: [{ extensions: { classification: 'FORBIDDEN' }, message: sensitive }] }, 'Graph access denied'],
  ['rate limit', { errors: [{ message: sensitive }, { extensions: { http: { status: 429 } } }] }, 'Graph rate limit'],
  ['unknown error', { errors: [{ message: sensitive }] }, 'GraphQL returned an error'],
  ['null response', null, 'null result'],
  ['null data', { data: null }, 'null result'],
  ['null hierarchy', { data: { jiraWorkItemHierarchy: null } }, 'null result'],
  ['missing hierarchy', { data: {} }, 'Malformed Graph data'],
  ['invalid edges', { data: { jiraWorkItemHierarchy: { edges: sensitive } } }, 'Malformed Graph data'],
] as const)('classifies %s without echoing Graph details', async (_, response, expected) => {
  graph.mockResolvedValueOnce(response);
  const load = loadLive(['KS-1']);
  await expect(load).rejects.toThrow('Teamwork Graph failed for KS-1.');
  await expect(load).rejects.toThrow(expected);
  await expect(load).rejects.not.toThrow(/private|bearer|secret|https|98765/i);
  expect(jira).toHaveBeenCalledTimes(1);
});
it('keeps usable edges and distinguishes GraphQL issues from thrown bridge errors', async () => {
  jira.mockResolvedValueOnce(issue(1, [block(2)]));
  graph.mockResolvedValueOnce({ ...page([2]), errors: [{ message: `Rate limit exceeded ${sensitive}` }] })
    .mockRejectedValueOnce({ status: 403, message: sensitive });
  const result = await loadLive(['KS-1']);
  expect(result.links).toEqual([{ from: 'KS-1', to: 'KS-2' }]);
  expect(result.warnings).toEqual([
    expect.stringMatching(/partial results for KS-1.*rate limit/),
    expect.stringMatching(/failed for KS-2.*bridge request failed.*access denied/),
  ]);
  expect(result.warnings.join()).not.toMatch(/private|bearer|secret|https|98765/i);
});
it.each(['graph', 'jira'] as const)('%s stops when no starting issues resolve', async mode => {
  jira.mockRejectedValue(new Error('site-private'));
  await expect(loadLive(['KS-1'], { mode })).rejects.toThrow(/starting issues/);
  expect(graph).not.toHaveBeenCalled();
});
it.each(['graph', 'jira'] as const)('%s rejects invalid input before contacting Jira', async mode => {
  await expect(loadLive(['KS-1?expand=all'], { mode })).rejects.toThrow(/keys/);
  expect(jira).not.toHaveBeenCalled();
});
it.each(['graph', 'jira'] as const)('%s fails immediately outside the Forge iframe', async mode => {
  const top = {};
  vi.stubGlobal('window', { self: top, top });
  try {
    await expect(loadLive(['KS-1'], { mode })).rejects.toThrow(/inside Jira/);
    expect(api.view.getContext).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});
it.each(['graph', 'jira'] as const)('%s limits distinct starts and never promotes a downstream discovery', async mode => {
  jira.mockResolvedValueOnce(issue(1, [block(6)]));
  graph.mockResolvedValueOnce(page([6]));
  const result = await loadLive([1, 2, 3, 4, 5, 6].map(i => `KS-${i}`), { mode });
  expect(result.items.filter(i => i.candidate)).toHaveLength(5);
  expect(result.items[5].candidate).toBe(false);
  expect(result.warnings.join()).toMatch(/first 5/);
});
it.each(['graph', 'jira'] as const)('%s limits depth to four hops', async mode => {
  jira.mockImplementation(async (path: string) => {
    const id = Number(path.match(/(\d+)\?/)![1]);
    return issue(id, [block(id + 1)]);
  });
  graph.mockImplementation(async (_, { id }) => page([Number(id.split('/').pop()) + 1]));
  const result = await loadLive(['KS-1'], { mode });
  expect(result.items).toHaveLength(5);
  expect(graph).toHaveBeenCalledTimes(mode === 'jira' ? 0 : 4);
  expect(result.warnings.join()).toMatch(/4 hops/);
});
it.each(['graph', 'jira'] as const)('%s caps nodes while keeping edges to already known issues', async mode => {
  jira.mockResolvedValueOnce(issue(1, Array.from({ length: 24 }, (_, i) => block(i + 2))))
    .mockResolvedValueOnce(issue(2, [block(1)]));
  graph.mockResolvedValueOnce(page(Array.from({ length: 24 }, (_, i) => i + 2)))
    .mockResolvedValueOnce(page([1]));
  const result = await loadLive(['KS-1'], { mode });
  expect(result.items).toHaveLength(24);
  expect(jira).toHaveBeenCalledTimes(24);
  expect(result.links).toContainEqual({ from: 'KS-2', to: 'KS-1' });
  expect(result.warnings.join()).toMatch(/24 issues/);
});
it.each([
  { cursors: ['a', 'a'], warning: /pagination/ },
  { cursors: ['a', 'b', 'c'], warning: /3 pages/ },
])('bounds pagination for $cursors', async ({ cursors, warning }) => {
  jira.mockResolvedValueOnce(issue(1, [block(2)]));
  for (const cursor of cursors) graph.mockResolvedValueOnce(page([2], cursor));
  const result = await loadLive(['KS-1']);
  expect(result.links).toHaveLength(1);
  expect(graph).toHaveBeenCalledTimes(cursors.length + 1);
  expect(result.warnings.join()).toMatch(warning);
});
it('stops waiting for an in-flight Graph request on abort', async () => {
  const controller = new AbortController();
  graph.mockImplementation(() => {
    controller.abort();
    return new Promise(() => {});
  });
  await expect(loadLive(['KS-1'], { signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
  expect(graph).toHaveBeenCalledTimes(1);
});
it.each(['graph', 'jira'] as const)('%s bounds Jira calls even if every downstream lookup fails', async mode => {
  jira.mockResolvedValueOnce(issue(1, Array.from({ length: 48 }, (_, i) => block(i + 2)))).mockRejectedValue(new Error('site-private'));
  graph.mockResolvedValueOnce(page(Array.from({ length: 24 }, (_, i) => i + 2), 'a'))
    .mockResolvedValueOnce(page(Array.from({ length: 24 }, (_, i) => i + 26)));
  await expect(loadLive(['KS-1'], { mode })).rejects.toThrow(/48 Jira lookups/);
  expect(jira).toHaveBeenCalledTimes(48);
});
it.each(['graph', 'jira'] as const)('%s times out a stalled context request without starting Jira reads', async mode => {
  vi.useFakeTimers();
  try {
    api.view.getContext.mockImplementation(() => new Promise(() => {}));
    const failure = expect(loadLive(['KS-1'], { mode })).rejects.toThrow(/timed out/);
    await vi.advanceTimersByTimeAsync(15_000);
    await failure;
    expect(jira).not.toHaveBeenCalled();
  } finally {
    vi.useRealTimers();
  }
});

const keyOnly = (key: string) => ({ type: { outward: 'blocks' }, outwardIssue: { key } });

it('confirms exact key-only targets, rejects mismatched IDs and never queues unconfirmed items', async () => {
  jira.mockResolvedValueOnce(issue(1, [
    keyOnly('KS-2'), keyOnly('KS-3'), { type: { name: 'Blocks' }, outwardIssue: { id: '8', key: 'KS-4' } },
  ]));
  graph.mockResolvedValueOnce(page([2, 4, 5]));
  const result = await loadLive(['KS-1', 'KS-4']);
  expect(result.items.map(item => item.id)).toEqual(['KS-1', 'KS-4', 'KS-2']);
  expect(result.links).toEqual([{ from: 'KS-1', to: 'KS-2' }]);
  expect(graphIds()).toEqual([1, 4, 2].map(ari));
  expect(result.warnings.join()).toMatch(/2 outgoing Blocks.*KS-3.*KS-4/);
});

it('rejects unrelated Graph neighbors even if Jira lists them as inward Blocks', async () => {
  jira.mockResolvedValueOnce(issue(1, [{ type: { name: 'Blocks' }, inwardIssue: { id: '2' } }]));
  graph.mockResolvedValueOnce(page([2, 3]));
  await expect(loadLive(['KS-1'])).rejects.toThrow(/No usable outgoing Blocks/);
  expect(jira).toHaveBeenCalledTimes(1);
});

it('uses only visible Jira Blocks in opt-in mode, including cycles and shared targets', async () => {
  jira.mockResolvedValueOnce(issue(1, [
    block(3), block(3), keyOnly('KS-4'), { type: { name: 'Blocks' }, inwardIssue: { id: '5' } },
    { type: { name: 'Related' }, outwardIssue: { id: '6' } }, keyOnly('../invalid'),
  ])).mockResolvedValueOnce(issue(2, [block(3)]))
    .mockResolvedValueOnce(issue(3, [block(1), block(7)]))
    .mockResolvedValueOnce(issue(4))
    .mockRejectedValueOnce(new Error(sensitive));
  const onProgress = vi.fn();
  const result = await loadLive(['KS-1', 'KS-2'], { mode: 'jira', onProgress });
  expect(result.source).toBe('jira');
  expect(result.items).toEqual([1, 2, 3, 4].map(i => ({
    id: `KS-${i}`, title: `Summary ${i}`, cost: 0, value: 0, candidate: i <= 2,
  })));
  expect(result.links).toEqual([[1, 3], [1, 4], [2, 3], [3, 1]].map(([a, b]) =>
    ({ from: `KS-${a}`, to: `KS-${b}` })));
  expect(result.warnings).toEqual([expect.stringContaining('downstream issue')]);
  expect(JSON.stringify([result, onProgress.mock.calls])).not.toMatch(/graph|private|secret/i);
  expect(graph).not.toHaveBeenCalled();
  expect(jira).toHaveBeenCalledTimes(5);
});

it('explains an empty Jira simulation without Graph claims', async () => {
  const load = loadLive(['KS-1'], { mode: 'jira' });
  await expect(load).rejects.toThrow(/No usable outgoing Blocks.*Jira/);
  await expect(load).rejects.not.toThrow(/graph|indexing/i);
  expect(graph).not.toHaveBeenCalled();
});

it.each(['graph', 'jira'] as const)('%s rejects a redirected key-only link', async mode => {
  jira.mockResolvedValueOnce(issue(1, [keyOnly('KS-9')])).mockResolvedValueOnce(issue(2));
  graph.mockResolvedValueOnce(page([2]));
  await expect(loadLive(['KS-1'], { mode })).rejects.toThrow(/downstream issue/);
  expect(graph).toHaveBeenCalledTimes(mode === 'jira' ? 0 : 1);
});

it.each(['graph', 'jira'] as const)('%s aborts downstream Jira reads', async mode => {
  const controller = new AbortController();
  jira.mockResolvedValueOnce(issue(1, [block(2), block(3)])).mockImplementationOnce(() => {
    controller.abort();
    return new Promise(() => {});
  });
  graph.mockResolvedValueOnce(page([2, 3]));
  await expect(loadLive(['KS-1'], { mode, signal: controller.signal })).rejects.toMatchObject({ name: 'AbortError' });
  expect(jira).toHaveBeenCalledTimes(2);
  expect(graph).toHaveBeenCalledTimes(mode === 'jira' ? 0 : 1);
});
