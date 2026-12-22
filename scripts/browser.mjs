import { embedded } from "./embedded.mjs"
import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
import { readFile, mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try {
  const p=await browser.newPage({viewport:{width:1360,height:900}})
  p.setDefaultTimeout(4500)
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(pathToFileURL(resolve('preview/Kill-Switch.html')).href)
  await p.getByText('$240,000',{exact:true}).waitFor()
  const button=name=>p.getByRole('button',{name,exact:true})
  const totals=async(a,b)=>assert.deepEqual(await p.locator('.metric strong').allTextContents(),[a,b])
  await mkdir('.playwright',{recursive:true})
  const shot=async name=>p.screenshot({path:'.playwright/'+name+'.png',fullPage:true})
  await totals('$50,000','$240,000')
  await shot('initial')
  await p.locator('.inspect').filter({hasText:'MKT-48'}).click()
  assert.equal(await p.locator('.route').count(),2)
  await button('Apply keep plan').click()
  await totals('$42,000','$0')
  await shot('kept')
  await button('Restore full cut').click()
  await p.getByRole('switch',{name:'Cut MKT-42'}).click()
  await totals('$45,000','$90,000')
  await button('Edit USD for MKT-48').click()
  await p.getByLabel('MKT-48 value USD').fill('91000')
  await button('Save estimates').click()
  await totals('$45,000','$91,000')
  await button('Export Markdown').click()
  const [download] = await Promise.all([p.waitForEvent('download'),p.getByText('Download .md').click()])
  const text=await readFile(await download.path(),'utf8')
  assert.match(text,/\$91,000/)
  assert.match(text,/MKT-46 BLOCKS MKT-48/)
  assert.match(text,/Sample scenario/)
  await p.keyboard.press('Escape')
  await button('Reset sample').click()
  await totals('$50,000','$240,000')
  await button('Load from Jira').click()
  await p.getByPlaceholder('PROJ-12, PROJ-34').fill('ABC-1')
  await p.locator('dialog .primary').click()
  await p.getByRole('alert').waitFor()
  assert.match(await p.getByRole('alert').innerText(),/inside Jira/)
  await button('Cancel').click()
  await totals('$50,000','$240,000')
  for (const width of [1100,768,390]) {
    await p.setViewportSize({width,height:820})
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    await shot(String(width))
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width)
  }
  assert.deepEqual(errors,[])
  console.log('Chrome passed: decision totals, both paths, keep/restore, edit, export, no Forge fallback, widths 1360/1100/768/390.')
  await embedded(browser)
} finally { await browser.close() }
