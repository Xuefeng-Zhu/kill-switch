import { expect, it } from 'vitest'
import { analyze } from '../src/engine'
import type { Scenario } from '../src/model'
import { markdown } from '../src/ui/decision'

it.each([
  ['sample','Sample scenario'],
  ['live','Teamwork Graph neighbors confirmed as outgoing Blocks in Jira'],
  ['jira','Jira only · Teamwork Graph not checked'],
] as const)('labels %s exports and keeps paths and estimates intact', (source, label) => {
  const s: Scenario = {
    name:'Decision',source,warnings:[],
    items:[
      {id:'A-1',title:'Book venue',cost:3250,value:0,candidate:true},
      {id:'A-2',title:'Open registration',cost:0,value:0,candidate:false},
      {id:'A-3',title:'Launch',cost:0,value:11800,candidate:false},
    ],
    links:[{from:'A-1',to:'A-2'},{from:'A-2',to:'A-3'}],
  }
  const result=analyze(s,['A-1'])
  const doc=markdown(s,result)
  expect(doc.split('\n')[2].startsWith(label+' · ')).toBe(true)
  expect(doc).toContain('$3,250')
  expect(doc).toContain('$11,800')
  expect(doc).toContain('A-1 BLOCKS A-2\n- A-2 BLOCKS A-3')
  expect(result.paths['A-3']).toEqual(['A-1','A-2','A-3'])
})
