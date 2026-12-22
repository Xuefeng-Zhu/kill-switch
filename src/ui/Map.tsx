import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight, Check, CircleAlert, Flag, Layers, ListChecks, Pencil, X } from 'lucide-react'
import type { Scenario, Result, Item } from '../model'
import { routes, usd } from './decision'

const gap = 88, height = 100, pitch = 118, pad = 32

function layout(s: Scenario) {
  const depth = new Map<string, number>()
  const order: Item[] = []
  const visit = (item: Item) => {
    if (depth.has(item.id)) return
    depth.set(item.id, 0)
    for (const l of s.links) if (l.from === item.id) visit(s.items.find(i => i.id === l.to)!)
    order.unshift(item)
  }
  s.items.filter(i => i.candidate).forEach(visit)
  s.items.forEach(visit)
  // Only forward edges advance a rank. Return edges use the outer gutters.
  for (const item of order) {
    if (item.candidate) continue
    const parents = s.links.filter(l => l.to === item.id).map(l => depth.get(l.from)!)
    depth.set(item.id, 1 + Math.max(0, ...parents))
  }
  // Keep leaves at their dependency depth so short branches stay adjacent.
  const ranks = [...new Set(depth.values())].sort((a,b) => a-b)
  const cols = ranks.map(rank => s.items.filter(i => depth.get(i.id) === rank))
  const pos = new Map<string, {col:number,row:number}>()
  cols.forEach((items,col) => {
    const score = (i: Item) => {
      const rows = s.links.filter(l => l.to === i.id && pos.has(l.from)).map(l => pos.get(l.from)!.row)
      return rows.length ? rows.reduce((a,b) => a+b,0)/rows.length : Infinity
    }
    if (col) items.sort((a,b) => score(a)-score(b))
    items.forEach((i,row) => pos.set(i.id,{col,row}))
  })
  return {cols,pos}
}

type Props = {
  s: Scenario
  r: Result
  toggle: (id:string) => void
  edit: (id:string) => void
}

export function DependencyMap({s,r,toggle,edit}: Props) {
  const [selected, select] = useState('')
  const canvas = useRef<HTMLDivElement>(null)
  const [width, resize] = useState(0)
  useLayoutEffect(() => {
    const el = canvas.current!
    const observer = new ResizeObserver(() => resize(el.clientWidth))
    observer.observe(el)
    resize(el.clientWidth)
    return () => observer.disconnect()
  }, [])
  const {cols,pos} = layout(s)
  const count = cols.length
  const end = count - 1
  const unit = Math.max(246 + gap, (width - pad*2 + gap)/count)
  const left = (col:number) => pad + col*unit
  const paths = selected ? routes(s,r,selected) : []
  const focus = s.items.find(i => i.id === selected)
  const lost = [...r.cut,...r.affected]
  const links = s.links.map(l => ({...l, a:pos.get(l.from)!, b:pos.get(l.to)!}))
  const detours = links.filter(l => l.b.col !== l.a.col+1)
  const top = 52 + (detours.length ? 18 + Math.min(detours.length,10)*5 : 0)
  const mid = (row:number) => top + height/2 + row*pitch
  const downstream = new Set<string>()
  if (selected) {
    downstream.add(selected)
    for (const id of downstream) {
      for (const link of s.links) if (link.from === id) downstream.add(link.to)
    }
  }
  const lit = (from:string,to:string) => paths.some(p => p.some((id,k) => id===from && p[k+1]===to))
    || (downstream.has(from) || (!paths.length && to===selected))
  const neighbors = s.links.filter(l => lit(l.from,l.to)).flatMap(l => [l.from,l.to])
  const reached = s.items.filter(i => i.id !== selected && downstream.has(i.id) && i.value > 0)
  const outgoing = s.links.filter(l => l.from === selected).map(l => l.to)
  return <>
    <div className={count > 1 ? 'scroll multicolumn' : 'scroll'} tabIndex={0} role="region" aria-label="Scrollable dependency map">
      <div className="canvas" ref={canvas} style={{minWidth:count*246+gap*end+pad*2,height:top+Math.max(...cols.map(c=>c.length))*pitch+6}}>
        <svg className="wires" aria-hidden="true" width="100%" height="100%">
          <defs>{['risk','kept'].map(t => <marker key={t} id={t} markerWidth="9" markerHeight="10" refX="8" refY="5" orient="auto" markerUnits="userSpaceOnUse">
            <path d="M0 0L9 5L0 10Z" className={t}/>
          </marker>)}</defs>
          {width>0 && links.slice().sort((a,b)=>Number(lit(a.from,a.to))-Number(lit(b.from,b.to))).map((l,k)=>{
            const {a,b,from,to}=l
            const x=left(a.col+1)-gap, y=mid(a.row), tx=left(b.col)-3, ty=mid(b.row)
            const tone=lost.includes(from)?'risk':'kept'
            const track=detours.indexOf(l)%10
            const rail=top-12-track*5
            const dx=14+track*1.5
            const d=track<0 ? `M${x} ${y} C${x+45} ${y} ${tx-45} ${ty} ${tx} ${ty}`
              : `M${x} ${y} H${x+dx} V${rail} H${tx-dx} V${ty} H${tx}`
            return <g key={k} opacity={selected && !lit(from,to) ? 0.18 : 1}>
              <path d={d} fill="none" stroke="currentColor" className={tone} strokeLinejoin="round" strokeWidth={lit(from,to)?3:1.8} markerEnd={'url(#'+tone+')'}/>
              <circle cx={x+2} cy={y} r="3.5" className={tone}/>
            </g>
          })}
        </svg>
        {cols.map((items,col)=>{
          const candidates = items[0].candidate
          const commitments = s.source === 'sample' && col === end && !candidates
          const Icon=candidates?ListChecks:commitments?Flag:Layers
          const heading = candidates ? 'Candidate work' : commitments ? 'Commitments'
            : col === 1 ? 'Downstream work' : 'Downstream work · Level ' + col
          return <section className="column" key={col} style={{left:left(col),width:unit-gap}}>
            <h3><Icon size={17}/>{heading} <span>{items.length}</span></h3>
            {items.map((i,row)=>{
              const cut=r.cut.includes(i.id), atRisk=r.affected.includes(i.id)
              const status=atRisk?'At risk':'No impact found'
              return <article key={i.id} style={{top:top+row*pitch,height}} className={'node '+(cut||atRisk?'risk':'kept')+(selected===i.id?' selected':neighbors.includes(i.id)?' related':'')}>
                <button className="inspect" aria-pressed={selected===i.id} onClick={()=>select(i.id===selected?'':i.id)} title={i.title}>
                  <span className="key">{i.id}</span>
                  <strong>{i.title}</strong>
                  <span className="nodeFoot">
                    {i.candidate ? <>{usd(i.cost)} cost{atRisk && <b> · At risk</b>}</> :
                      <b>{atRisk?<CircleAlert size={15}/>:<Check size={15}/>}{status}</b>}
                    {i.value>0 && <span>{usd(i.value)} value</span>}
                    {!i.candidate&&!i.value && <span>Unvalued</span>}
                  </span>
                </button>
                {i.candidate && <button className="switch" role="switch" aria-checked={cut} aria-label={'Cut '+i.id} onClick={()=>toggle(i.id)}>{cut?'Cut':'Keep'}<i/></button>}
                <button className="pencil" aria-label={'Edit USD for '+i.id} title="Edit USD estimates" onClick={()=>edit(i.id)}><Pencil size={15}/></button>
              </article>
            })}
          </section>
        })}
      </div>
    </div>
    {focus && <div className="evidence" aria-live="polite">
      <div><strong>{focus.id} · {focus.title}</strong>
        {paths.length ? paths.map(p=><div key={p[0]} className="route">Cut {p.map((id,j)=><span key={id}>{j>0&&<ArrowRight size={16}/>}{id}</span>)}</div>) : <p>No path from a current cut in the visible graph.</p>}
        {outgoing.length>0 && <p>Blocks {outgoing.join(', ')}</p>}
        {reached.length>0 && <p>Linked value downstream · {reached.map(i=>i.id+' ('+usd(i.value)+')').join(', ')}</p>}
        <p>{focus.value?usd(focus.value)+' entered value':'No value entered'}{r.affected.includes(focus.id)&&focus.candidate?' · Kept but blocked by another cut':''}</p>
      </div>
      <button onClick={()=>edit(focus.id)}>Edit USD</button><button aria-label="Close inspection" onClick={()=>select('')}><X size={18}/></button>
    </div>}
  </>
}
