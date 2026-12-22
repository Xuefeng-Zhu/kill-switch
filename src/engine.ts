import type { Item, Result, Scenario } from './model';

function dollars(amount: number, field: string): number {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new Error(`${field} must be a nonnegative safe integer in dollars`);
  }
  return amount;
}

// A missing prerequisite blocks work even when its other prerequisites survive.
// Visiting each node once also gives a shortest path from the nearest root.
function traverse(edges: Map<string, string[]>, roots: string[]) {
  const queue = [...roots];
  const parent = new Map<string, string | null>();
  for (const root of roots) parent.set(root, null);
  for (const id of queue) {
    for (const next of edges.get(id)!) {
      if (parent.has(next)) continue;
      parent.set(next, id);
      queue.push(next);
    }
  }
  return parent;
}

export function analyze(s: Scenario, cutIds: string[]): Result {
  const items = new Map<string, Item>();
  const forward = new Map<string, string[]>();
  const reverse = new Map<string, string[]>();
  const valuable: string[] = [];

  for (const item of s.items) {
    const { id, cost, value } = item;
    if (typeof id !== 'string' || !id.trim() || id !== id.trim()) {
      throw new Error('Invalid item ID');
    }
    if (items.has(id)) throw new Error(`Duplicate item ID: ${id}`);
    if (typeof item.candidate !== 'boolean') throw new Error(`Invalid candidate flag: ${id}`);
    dollars(cost, `${id} cost`);
    dollars(value, `${id} value`);
    items.set(id, item);
    forward.set(id, []);
    reverse.set(id, []);
    if (value > 0) valuable.push(id);
  }

  for (const { from, to } of s.links) {
    const children = forward.get(from);
    const prerequisites = reverse.get(to);
    if (!children || !prerequisites) throw new Error(`Unknown link endpoint: ${from} -> ${to}`);
    children.push(to);
    prerequisites.push(from);
  }

  const selected = new Set(cutIds);
  for (const id of selected) {
    if (!items.get(id)?.candidate) throw new Error(`Invalid cut candidate: ${id}`);
  }

  // Break shortest-path ties by ID, independent of selection and Jira link order.
  const cut = [...selected].sort();
  for (const children of forward.values()) children.sort();
  const lost = traverse(forward, cut);
  const affected = [...lost.keys()].filter(id => !selected.has(id));
  const exposed = [...lost.keys()].filter(id => items.get(id)!.value > 0);
  const paths = Object.fromEntries([...lost.keys()].map(id => {
    const path: string[] = [];
    for (let at: string | null = id; at !== null; at = lost.get(at)!) path.push(at);
    return [id, path.reverse()] as const;
  }));

  // Every cut upstream of value must be restored, including those hidden
  // behind another cut. No remaining cut can reach a positive-value item.
  const required = traverse(reverse, valuable);
  const retain = cut.filter(id => required.has(id));
  const total = (ids: string[], field: 'cost' | 'value') =>
    dollars(ids.reduce((sum, id) => sum + items.get(id)![field], 0), `Total ${field}`);
  const savings = total(cut, 'cost');
  const retainCost = total(retain, 'cost');
  return {
    cut, affected, exposed, savings, exposure: total(exposed, 'value'),
    paths, retain, retainCost, safeSavings: savings - retainCost,
  };
}
