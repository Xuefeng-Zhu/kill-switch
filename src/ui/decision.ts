import type { Scenario, Result } from '../model'

export const usd = (n: number) => '$' + n.toLocaleString('en-US')
export const candidates = (s: Scenario) => s.items.filter(i => i.candidate).map(i => i.id)
export const assumptions = 'All amounts are entered USD estimates. Savings count only cut costs. A cut puts its own value and all work reachable through BLOCKS at risk. Each value counts once. Missing links and unvalued work can hide additional risk.'

// Include a shortest route from each cut, even if another cut is closer.
export function routes(s: Scenario, r: Result, id: string) {
  const paths: string[][] = []
  for (const start of r.cut) {
    const queue = [[start]]
    const seen = new Set([start])
    for (const path of queue) {
      const last = path.at(-1)!
      if (last === id) paths.push(path)
      for (const {from,to} of s.links) {
        if (from !== last || seen.has(to)) continue
        seen.add(to)
        queue.push([...path, to])
      }
    }
  }
  return paths
}

function escapeText(str: string) {
  return str.replace(/[\r\n]+/g, ' ').replace(/[\\|*_[\]<>#~`]/g, '\\$&')
}

export function markdown(s: Scenario, r: Result) {
  const lost = [...r.cut, ...r.affected]
  const list = (ids: string[]) => ids.map(escapeText).join(', ') || 'None'
  const affected = s.links.filter(l => lost.includes(l.from))
  return [
    '# Kill Switch — ' + escapeText(s.name),
    '', (s.source === 'live' ? 'Teamwork Graph neighbors confirmed as outgoing Blocks in Jira' : s.source === 'jira' ? 'Jira only · Teamwork Graph not checked' : 'Sample scenario') + ' · ' + new Date().toISOString(),
    '', ...s.warnings.map(w => '> Incomplete graph — ' + escapeText(w)), '',
    '## Simulated decision', '',
    '- Cut: ' + list(r.cut),
    '- Kept: ' + list(candidates(s).filter(id => !r.cut.includes(id))),
    '- Estimated savings: ' + usd(r.savings),
    '- Value at risk (entered estimates): ' + usd(r.exposure) + ' (' + list(r.exposed) + ')',
    '- Downstream at risk: ' + list(r.affected),
    '- Unvalued downstream at risk: ' + list(r.affected.filter(id => !r.exposed.includes(id))),
    ...(r.retain.length ? ['- To reach $0 entered exposure on this graph, also keep ' + list(r.retain) + ' (' + usd(r.retainCost) + '). Estimated savings: ' + usd(r.safeSavings)] : []),
    '', '## Entered estimates (USD)', '',
    'Key | Work | Candidate cost | Value | Status',
    '--- | --- | --- | --- | ---',
    ...s.items.map(i => [escapeText(i.id),escapeText(i.title),i.candidate ? usd(i.cost) : '—', i.value ? usd(i.value) : 'Unvalued', r.cut.includes(i.id) ? 'Cut' : r.affected.includes(i.id) ? 'At risk' : i.candidate ? 'Kept' : 'No impact found'].join(' | ')),
    '', '## Affected links', '',
    ...(affected.length ? affected.map(l => '- ' + escapeText(l.from) + ' BLOCKS ' + escapeText(l.to)) : ['None shown']),
    '', '## Assumptions', '', assumptions + ' A single blocked prerequisite is sufficient. This simulation makes no changes to Jira.'
  ].join('\n')
}
