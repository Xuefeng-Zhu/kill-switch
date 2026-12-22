// Host simulation only, never imported by the app. Load actual Vite production
// assets with the actual Forge bridge library, mocking only the Jira host.
import { strict as assert } from 'node:assert'
import { resolve } from 'node:path'

export async function embedded(browser) {
  const p=await browser.newPage({viewport:{width:1160,height:880}})
  p.setDefaultTimeout(5000)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route('**/*',async route=>{
    const {origin,pathname}=new URL(route.request().url())
    if (origin!=='https://jira.test') return route.abort()
    if (pathname==='/host') return route.fulfill({contentType:'text/html',body:'<iframe width="1090" height="850" src="/index.html"></iframe>'})
    if (!/^\/(index\.html|assets\/[\w.-]+\.(js|css))$/.test(pathname)) return route.abort()
    return route.fulfill({path:resolve('static/dist',pathname.slice(1))})
  })
  await p.addInitScript(()=>{
    if(window===window.top) return
    window.historyCalls=[]
    window.__bridge={callBridge:async (method,payload)=>{
      window.historyCalls.push({method,payload})
      if(method==='getContext')return {cloudId:'test-cloud'}
      if(method==='fetchProduct') {
        const id=payload.restPath.match(/(\d+)\?/)[1]
        const issuelinks=id==='1'?['2','9'].map(id=>({type:{name:'Blocks'},outwardIssue:{id,key:'LAB-'+id}})):[]
        return {status:200,body:JSON.stringify({id,key:'LAB-'+id,fields:{summary:'Test issue '+id,issuelinks}}),headers:{}}
      }
      if(method==='requestTeamworkGraph'){
        const id=payload.variables.id.split('/').at(-1)
        const edges=id==='1'?['2','3'].map(id=>({node:{id:'ari:cloud:jira:test-cloud:issue/'+id}})):[]
        return {data:{jiraWorkItemHierarchy:{edges,pageInfo:{hasNextPage:false,endCursor:null}}}}
      }
      throw Error('Unexpected RPC '+method)
    }}
  })
  await p.goto('https://jira.test/host')
  const f=p.frameLocator('iframe')
  await f.getByRole('button',{name:'Load from Jira'}).click()
  await f.getByPlaceholder('PROJ-12, PROJ-34').fill('lab-1')
  await f.locator('dialog .primary').click()
  try {
    await f.getByText('Test issue 2',{exact:true}).waitFor()
  }catch(e){
    console.error(await f.locator('body').innerText(), errors)
    throw e
  }
  assert.equal(await f.locator('.node').count(),2)
  assert.equal(await f.locator('.wires g').count(),1)
  assert.match(await f.getByRole('alert').innerText(),/LAB-9/)
  assert.deepEqual(await f.locator('.metric strong').allTextContents(),['$0','$0'])
  await f.getByRole('button',{name:'Edit estimates',exact:true}).click()
  await f.getByLabel('LAB-1 cost USD').fill('3250')
  await f.getByLabel('LAB-2 value USD').fill('11800')
  await f.getByRole('button',{name:'Save estimates'}).click()
  assert.deepEqual(await f.locator('.metric strong').allTextContents(),['$3,250','$11,800'])
  await p.screenshot({path:'.playwright/embedded-simulated.png'})
  await f.getByRole('button',{name:'Apply keep plan'}).click()
  assert.deepEqual(await f.locator('.metric strong').allTextContents(),['$0','$0'])
  const calls=await f.locator('body').evaluate(()=>window.historyCalls)
  const graph=calls.filter(c=>c.method==='requestTeamworkGraph')
  assert.deepEqual(graph.map(c=>c.payload.variables.id),['ari:cloud:jira:test-cloud:issue/1','ari:cloud:jira:test-cloud:issue/2'])
  assert.ok(graph.every(c=>c.payload.query.includes('killSwitch_downstream') && c.payload.query.includes('jiraWorkItemHierarchy') && !/title|kinds/.test(c.payload.query) && !('kinds' in c.payload.variables)))
  assert.equal(calls.filter(c=>c.method==='fetchProduct').length,2)
  assert.ok(calls.filter(c=>c.method==='fetchProduct').every(c=>c.payload.fetchRequestInit.method==='GET'))
  await f.getByText('Teamwork Graph + Jira',{exact:true}).waitFor()
  await f.getByRole('button',{name:'Load from Jira'}).click()
  const dialog=f.getByRole('dialog')
  assert.equal(await dialog.getByRole('radio',{name:'Teamwork Graph + Jira'}).isChecked(),true)
  await dialog.getByRole('textbox').fill('LAB-2')
  await dialog.getByRole('button',{name:'Load from Jira'}).click()
  await dialog.getByText(/No usable outgoing Blocks/).waitFor()
  assert.equal(await f.locator('.node').count(),2)
  await dialog.getByRole('radio',{name:'Jira only'}).check()
  await dialog.getByRole('textbox').fill('LAB-1')
  await dialog.getByRole('button',{name:'Load from Jira'}).click()
  await f.getByText('Jira only · Graph not checked',{exact:true}).waitFor()
  assert.equal(await f.locator('.node').count(),3)
  const history=await f.locator('body').evaluate(()=>window.historyCalls)
  assert.equal(history.filter(c=>c.method==='requestTeamworkGraph').length,graph.length+1)
  await f.getByRole('button',{name:'Export Markdown'}).click()
  const text=await f.getByLabel('Decision Markdown').inputValue()
  assert.match(text,/Jira only · Teamwork Graph not checked/)
  assert.match(text,/LAB-1 BLOCKS LAB-9/)
  assert.doesNotMatch(text,/LAB-3/)
  assert.deepEqual(errors,[])
  console.log('Mock host passed: production assets, real bridge serialization, direction check, missing relationship, estimates, keep plan, failed reload and explicit Jira-only export.')
}
