import { expect, it } from 'vitest';
import { analyze } from '../src/engine';
import type { Item, Scenario } from '../src/model';
import { sample } from '../src/sample';

function item(id: string, cost = 0, value = 0): Item {
  return { id, title: id, candidate: cost > 0, cost, value };
}

function graph(items: Item[], ...edges: [string, string][]): Scenario {
  return {
    name: 'Test', source: 'live', warnings: [], items,
    links: edges.map(([from, to]) => ({ from, to })),
  };
}

const cyclic = graph(
  [item('A', 10), item('B', 20), item('C'), item('D', 30, 50), item('E', 40)],
  ['A', 'B'], ['B', 'C'], ['C', 'B'], ['C', 'D'], ['E', 'E'],
);

it('restores chained cuts across a cycle and counts a valuable cut itself', () => {
  expect(analyze(cyclic, ['E', 'D', 'B', 'A', 'A'])).toEqual({
    cut: ['A', 'B', 'D', 'E'], affected: ['C'], exposed: ['D'],
    savings: 100, exposure: 50, retain: ['A', 'B', 'D'], retainCost: 60, safeSavings: 40,
    paths: { A: ['A'], B: ['B'], C: ['B', 'C'], D: ['D'], E: ['E'] },
  });
  expect(analyze(cyclic, ['A']).paths.D).toEqual(['A', 'B', 'C', 'D']);
});

it('chooses deterministic shortest paths and counts shared descendants once', () => {
  const s = graph(
    [item('A', 7), item('B', 8), item('X'), item('Y'), item('Z', 9, 100), item('W', 0, 20)],
    ['A', 'Y'], ['A', 'X'], ['B', 'X'], ['X', 'Z'], ['X', 'Z'], ['Y', 'Z'],
    ['Z', 'W'], ['B', 'W'],
  );
  const original = structuredClone(s);
  const result = analyze(s, ['B', 'A', 'B']);
  expect(s).toEqual(original);
  expect(result).toMatchObject({
    savings: 15, exposure: 120, retain: ['A', 'B'],
    paths: { Z: ['A', 'X', 'Z'], W: ['B', 'W'] },
  });
  expect([...result.affected].sort()).toEqual(['W', 'X', 'Y', 'Z']);
  expect(analyze({ ...s, links: [...s.links].reverse(), items: [...s.items].reverse() }, ['A', 'B']))
    .toEqual(result);
});

it('matches Partner launch totals and distinguishes the shared commitment', () => {
  expect(sample.name).toBe('Partner launch');
  expect(sample.items).toHaveLength(9);
  const all = sample.items.filter(i => i.candidate).map(i => i.id);
  expect(analyze(sample, all)).toMatchObject({
    savings: 50000, exposure: 240000, retainCost: 8000, safeSavings: 42000,
    retain: ['MKT-42', 'MKT-43'], exposed: ['MKT-47', 'MKT-48'],
  });
  expect(analyze(sample, ['MKT-41']).exposure).toBe(0);
  expect(analyze(sample, ['MKT-42']).exposure).toBe(240000);
  expect(analyze(sample, ['MKT-43']).exposure).toBe(90000);
});

it('protects all value and requires every retained cut for every subset', () => {
  for (const s of [sample, cyclic]) {
    const ids = s.items.filter(i => i.candidate).map(i => i.id);
    for (let mask = 0; mask < 2 ** ids.length; mask++) {
      const cuts = ids.filter((_, i) => mask & (1 << i));
      const { retain, safeSavings } = analyze(s, cuts);
      const remaining = cuts.filter(id => !retain.includes(id));
      expect(analyze(s, remaining)).toMatchObject({ exposed: [], exposure: 0, savings: safeSavings });
      for (const id of retain) {
        expect(analyze(s, [...remaining, id]).exposure).toBeGreaterThan(0);
      }
    }
  }
});

it('rejects unknown or ineligible cuts, duplicate or blank IDs and dangling links', () => {
  for (const id of ['unknown', 'C']) expect(() => analyze(cyclic, [id])).toThrow(/candidate/);
  for (const s of [
    graph([item('A'), item('A')]), graph([item(' ')]),
    graph([item('A')], ['A', 'B']), graph([item('A')], ['B', 'A']),
  ]) expect(() => analyze(s, [])).toThrow();
});

it.each([-1, 0.5, NaN, Infinity, -Infinity, Number.MAX_SAFE_INTEGER + 1])(
  'rejects invalid dollars %s even on disconnected items', amount => {
    expect(() => analyze(graph([item('A', amount)]), [])).toThrow(/cost/);
    expect(() => analyze(graph([item('A', 0, amount)]), [])).toThrow(/value/);
  },
);

it('allows free candidates and rejects unsafe totals', () => {
  const max = Number.MAX_SAFE_INTEGER;
  const free = { ...item('A', 0, max), candidate: true };
  expect(analyze(graph([free]), ['A'])).toMatchObject({ retain: ['A'], exposure: max });
  expect(() => analyze(graph([free, item('B', 1, 1)]), ['A', 'B'])).toThrow(/value/);
  expect(() => analyze(graph([item('A', max), item('B', 1)]), ['A', 'B'])).toThrow(/cost/);
});
