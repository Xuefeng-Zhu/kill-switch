import { useState } from 'react'
import { ArrowRight, CircleAlert, Download, Eye, FileDown, GitFork, Pencil, RotateCcw, Scissors, ShieldCheck, TriangleAlert } from 'lucide-react'
import { analyze } from './engine'
import { sample } from './sample'
import type { Scenario } from './model'
import { assumptions, candidates, markdown, usd } from './ui/decision'
import { DependencyMap } from './ui/Map'
import { Dialog, Estimates, JiraLoad } from './ui/Dialogs'

export default function App() {
  const [s,setScenario] = useState<Scenario>(sample)
  const [cut,setCut] = useState(candidates(sample))
  const [version,setVersion] = useState(0)
  const [modal,open] = useState<''|'edit'|'load'|'export'>('')
  const [item,setItem] = useState('')
  const [applied,mark] = useState(false)
  const close=()=>open('')
  function edit(id='') {setItem(id); open('edit')}
  function replace(next:Scenario) {
    setScenario(next)
    setCut(candidates(next))
    setVersion(v=>v+1)
    mark(false)
    close()
  }
  const live=s.source!=='sample'
  const sourceLabel=s.source==='live'?'Teamwork Graph + Jira':s.source==='jira'?'Jira only · Graph not checked':'Sample'
  const all=candidates(s)
  const r=analyze(s,cut)
  const unknown=r.affected.filter(id=>!r.exposed.includes(id))
  const plan=r.retain.length>0
  const hasValues=s.items.some(i=>i.value>0)
  const notes=markdown(s,r)
  const warnings=s.warnings.length>0
  return <main>
    <header>
      <div className="brand">
        <svg width="42" height="32" viewBox="0 0 42 32" aria-hidden="true">
          <rect y="2" width="42" height="28" rx="14" fill="#202522"/>
          <circle cx="27" cy="16" r="11" fill="#ff6443"/>
          <path d="M29 7l-9 11h6l-1 7 9-12h-6z" fill="white"/>
        </svg>Kill Switch
      </div>
      <span className="readonly"><Eye size={16}/> Read only</span>
      <button className="ink" onClick={()=>open('load')}><Download size={17}/>Load from Jira</button>
    </header>
    <div className="titlebar">
      <h1>{s.name}</h1><span className={'badge '+(live?'live':'')}>{sourceLabel}</span>
      <div className="tools">
        <button className="plain" onClick={()=>replace(sample)}><RotateCcw size={16}/>{live?'Back to sample':'Reset sample'}</button>
        <button onClick={()=>open('export')}><FileDown size={17}/>Export Markdown</button>
      </div>
    </div>
    {!live && <p className="prompt">Which work can you pause without putting the partner webinars at risk?</p>}
    {warnings && <aside role="alert"><TriangleAlert size={19}/><div><strong>Incomplete graph · Additional work may be at risk</strong>{s.warnings.map((w,k)=><div key={k}>{w}</div>)}</div></aside>}
    {live && <div className="liveHelp"><p>Enter your own USD estimates to simulate cuts. Costs and values start at $0. Investigate missing estimates and incomplete links before cutting work.</p><button onClick={()=>edit()}><Pencil size={16}/>Edit USD estimates</button></div>}
    <section className="summary" aria-label="Simulated impact" aria-live="polite">
      <div className="metric">
        <h2><Scissors size={18}/>Estimated savings <span className="currency">USD</span></h2>
        <strong>{usd(r.savings)}</strong>
        <p>{cut.length} of {all.length} candidates cut</p>
      </div>
      <div className="metric">
        <h2><CircleAlert size={19}/>Value at risk</h2>
        <strong className={r.exposure?'danger':''}>{usd(r.exposure)}</strong>
        <p>{r.exposed.length} valued {r.exposed.length===1?'item':'items'} exposed</p>
      </div>
      <div className="plan">
        <div>
          <h2><ShieldCheck size={21}/>{plan?'Keep '+usd(r.retainCost)+' of work':applied?'Keep plan applied':!hasValues?'No values entered':'No entered value exposed'}</h2>
          {plan ? <><p>{usd(r.safeSavings)} savings · $0 entered value exposed</p><small>Keep {new Intl.ListFormat('en-US').format(r.retain)}</small></> :
            <p>{warnings?'Only visible links are included. ':''}Unvalued work may still be at risk.</p>}
        </div>
        {plan && <button className="primary" onClick={()=>{setCut(cut.filter(id=>!r.retain.includes(id)));mark(true)}}>Apply keep plan <ArrowRight size={17}/></button>}
        {!plan && cut.length<all.length && <button onClick={()=>{setCut(all);mark(false)}}>Restore full cut</button>}
      </div>
    </section>
    <section className="mapPanel">
      <div className="mapHead">
        <h2><GitFork size={22}/>Dependency map</h2>
        <span>{r.affected.length} downstream at risk · {unknown.length} unvalued</span>
        <div className="tools">
          {plan && cut.length<all.length && <button className="plain" onClick={()=>{setCut(all);mark(false)}}>Restore full cut</button>}
          <button onClick={()=>edit()}><Pencil size={16}/>Edit estimates</button>
        </div>
      </div>
      <DependencyMap key={version} s={s} r={r} edit={edit} toggle={id=>{
        setCut(cut.includes(id)?cut.filter(c=>c!==id):[...cut,id])
        mark(false)
      }}/>
      <div className="legend">
        <span><i/>Cut or at risk</span><span><i/>Retained</span><span><ArrowRight size={18}/>Blocks</span>
        <span>Toggle cuts or select a card to trace impact.</span>
      </div>
    </section>
    <div className="notes"><p>{assumptions}</p>
      <p>{s.source==='live'?'Each link appears in Teamwork Graph and has an outgoing Blocks link in Jira.':s.source==='jira'?'Only Jira Blocks links were used. Teamwork Graph was not checked.':'This sample uses fictional data.'} No Jira writes. Edits clear when you reload.</p>
    </div>
    {modal==='load' && <JiraLoad save={replace} close={close}/>}
    {modal==='edit' && <Estimates id={item} s={s} close={close} save={next=>{setScenario(next);mark(false);close()}}/>}
    {modal==='export' && <Dialog title="Export decision" close={close}>
      <p>Download Markdown or copy the text below.</p>
      <textarea aria-label="Decision Markdown" readOnly value={notes} onFocus={e=>e.target.select()}/>
      <footer><button onClick={close}>Close</button><a className="primary" download="kill-switch.md" href={'data:text/markdown;charset=utf-8,'+encodeURIComponent(notes)}><Download size={17}/>Download .md</a></footer>
    </Dialog>}
  </main>
}
