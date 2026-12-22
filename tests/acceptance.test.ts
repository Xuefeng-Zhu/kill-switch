import { it, expect } from 'vitest'
import { analyze } from '../src/engine'
import type { Scenario } from '../src/model'

// Independent oracle: every directed graph without self-loops on 3 nodes,
// every distribution of valued nodes, every cut and every possible restoration.
it('matches exhaustive reachability and minimum retention on 4,096 scenarios', () => {
  let cases = 0
  const ids = ['A', 'B', 'C']
  const edges = ids.flatMap(from => ids.filter(to => from !== to).map(to => ({from,to})))
  const pick = (bits:number) => ids.filter((_, i) => bits & (1 << i))
  for (let g = 0; g < 64; g++) {
    const links = edges.filter((_, j) => g & (1 << j))
    const dist = ids.map(a => ids.map(b => a === b ? 0 : links.some(l=>l.from===a && l.to===b) ? 1 : Infinity))
    for (let k=0; k<3; k++) for (let i=0; i<3; i++) for (let j=0; j<3; j++)
      dist[i][j] = Math.min(dist[i][j], dist[i][k]+dist[k][j])
    for (let values = 0; values < 8; values++) {
      const s: Scenario = {
        name:'oracle', source:'sample', warnings:[], links,
        items:ids.map((id,i)=>({id,title:id,candidate:true,cost:1<<i,value:values & (1<<i)}))
      }
      const reach = (c:number,j:number) => Math.min(...pick(c).map(a=>dist[ids.indexOf(a)][j]))
      const loss = (c:number) => s.items.reduce((acc,item,j)=>acc+(isFinite(reach(c,j))?item.value:0),0)
      for (let cut=0; cut<8; cut++) {
        const r = analyze(s,pick(cut))
        const best = Math.min(...Array.from({length:8},(_,k)=>k).filter(k=>(k&cut)===k && !loss(cut ^ k)))
        expect([r.savings,r.exposure,r.retainCost,r.safeSavings,r.retain]).toEqual([cut,loss(cut),best,cut-best,pick(best)])
        for (const [j,id] of ids.entries()) {
          const path=r.paths[id]
          expect(path ? path.length-1 : Infinity).toBe(reach(cut,j))
          if (path) {
            expect(r.cut).toContain(path[0])
            expect(path.at(-1)).toBe(id)
            for(let p=1; p<path.length; p++) expect(dist[ids.indexOf(path[p-1])][ids.indexOf(path[p])]).toBe(1)
          }
        }
        cases++
      }
    }
  }
  expect(cases).toBe(4096)
}, 20000)
