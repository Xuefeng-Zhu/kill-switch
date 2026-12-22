import { useEffect, useRef, useState, type ReactNode } from 'react'
import { LoaderCircle, X } from 'lucide-react'
import type { Scenario } from '../model'
import { analyze } from '../engine'
import { candidates } from './decision'

type Close = {close:()=>void}
export function Dialog({title,close,children}:Close & {title:string,children:ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const el=ref.current!
    el.showModal()
    return ()=>el.close()
  },[])
  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={close}>
    <div className="dialogTitle"><h2 id="dialog-title">{title}</h2><button aria-label="Close" onClick={close}><X size={19}/></button></div>
    {children}
  </dialog>
}

export function Estimates({s,id,save,close}:Close & {s:Scenario,id:string,save:(s:Scenario)=>void}) {
  const [error, fail] = useState('')
  return <Dialog close={close} title="Edit USD estimates">
    <form onSubmit={e=>{
      e.preventDefault()
      const data = new FormData(e.currentTarget)
      const items=s.items.map((item,k)=>{
        const read=(field:'cost'|'value')=>{
          const v=data.get(field+k)
          return v===null ? item[field] : /^\d+$/.test(String(v)) ? Number(v) : NaN
        }
        return {...item,cost:read('cost'),value:read('value')}
      })
      if (['cost','value'].some(f=>!Number.isSafeInteger(items.reduce((a,i)=>a+i[f as 'cost'|'value'],0)))) {
        fail('Use nonnegative whole dollars. Each total must be at most $9,007,199,254,740,991.')
        return
      }
      save({...s,items})
    }}>
      <p>Enter whole dollars. Cost counts toward savings when cut. Value is the amount at risk if work is cut or blocked. Zero value means unvalued.</p>
      <div className="fields">
        {s.items.map((i,k)=> (!id||id===i.id) && <div className="field" key={i.id}>
          <strong>{i.id} · {i.title}</strong>
          {(['cost','value'] as const).map(f=>(f==='value'||i.candidate) && <label key={f}>{f==='cost'?'Cost':'Value'} ($)
            <input aria-label={i.id+' '+f+' USD'} name={f+k} defaultValue={i[f]} inputMode="numeric" required pattern="[0-9]+" title="Use whole dollars, digits only." onFocus={e=>e.target.select()}/>
          </label>)}
        </div>)}
      </div>
      {error && <p role="alert">{error}</p>}
      <footer><button type="button" onClick={close}>Cancel</button><button className="primary">Save estimates</button></footer>
    </form>
  </Dialog>
}

export function JiraLoad({close,save}: Close & {save:(s:Scenario)=>void}) {
  const [input,set] = useState('')
  const [mode,setMode] = useState<'graph'|'jira'>('graph')
  const [error,fail] = useState('')
  const [progress,report] = useState('')
  const request = useRef<AbortController>()
  useEffect(()=>()=>request.current?.abort(),[])
  function cancel() { request.current?.abort(); close() }
  return <Dialog title="Load from Jira" close={cancel}>
    <form onSubmit={async e=>{
      e.preventDefault()
      if(request.current) return
      const keys=[...new Set(input.trim().toUpperCase().split(/[\s,]+/))]
      if(keys.length>5||keys.some(k=>!(/^[A-Z][A-Z0-9_]*-[1-9]\d*$/.test(k)))) {
        fail('Enter 1–5 Jira issue keys, such as PROJ-12, PROJ-34.')
        return
      }
      const controller=request.current=new AbortController()
      const {signal}=controller
      fail('')
      report('Connecting to Jira…')
      try {
        const {loadLive}=await import('../live')
        if(signal.aborted) return
        const live=await loadLive(keys,{mode,signal,onProgress:msg=>{if(!signal.aborted) report(msg||'Reading links…')}})
        if(signal.aborted) return
        analyze(live,candidates(live))
        save(live)
      } catch(err) {
        if(!signal.aborted) fail(err instanceof Error ? err.message : 'Could not read Jira. Check your access and try again.')
      } finally {
        request.current=undefined
        if(!signal.aborted) report('')
      }
    }}>
      <fieldset className="sources" disabled={!!progress}>
        <legend>Dependency source</legend>
        <label><input type="radio" name="source" checked={mode==='graph'} onChange={()=>{setMode('graph');fail('')}}/>Teamwork Graph + Jira</label>
        <label><input type="radio" name="source" checked={mode==='jira'} onChange={()=>{setMode('jira');fail('')}}/>Jira only</label>
      </fieldset>
      <p>{mode==='graph'?'Follow Teamwork Graph neighbors that Jira confirms are blocked by the current work item. Missing links are flagged.':'Follow outgoing Blocks links directly in Jira. This skips Teamwork Graph verification.'}</p>
      <label>Candidate keys (1–5)<input value={input} disabled={!!progress} onChange={e=>{set(e.target.value);fail('')}} placeholder="PROJ-12, PROJ-34" /></label>
      <p>Candidates start cut. Loading replaces your estimates without changing Jira.</p>
      {progress&&<p role="status"><LoaderCircle className="spin" size={16}/> {progress}</p>}
      {error&&<p role="alert">{error}</p>}
      <footer><button type="button" onClick={cancel}>Cancel</button><button className="primary" disabled={!!progress}>Load from Jira</button></footer>
    </form>
  </Dialog>
}
