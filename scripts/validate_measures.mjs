// Independent reference calculations from the original DAX expressions.
// Run from any directory: node scripts/validate_measures.mjs
import { readFileSync } from 'node:fs'
import { resolveFilters } from '../frontend/src/data/filter.ts'
import { mergeGrain, reportMeasures } from '../frontend/src/data/measures.ts'

const files = {capacities:'capacities',workspaces:'workspaces',items:'items',users:'timepoint_users',workspaceUsers:'workspace_users',calendar:'calendar',parameters:'x_days_parameter',bridge:'x_days_date_bridge',facts:'timepoint_interactive'}
const data = Object.fromEntries(Object.entries(files).map(([key,name])=>[key,JSON.parse(readFileSync(new URL('../data/synthetic/'+name+'.json',import.meta.url),'utf8'))]))
const dates = data.calendar.map(r=>r.Date).sort()
const shift = (date,n)=>new Date(Date.parse(date+'T00:00:00Z')+n*86400000).toISOString().slice(0,10)
const count = (rows,key)=>rows.length ? new Set(rows.map(r=>r[key])).size : null
const total = rows=>rows.length ? rows.reduce((s,r)=>s+r['Total CU (s)'],0) : null
const denominator = 16*86400 // Preserved from source DAX; not SKU-adjusted.
const divide = (v,d)=>v==null||!d?null:v/d
const allowed = (values,v)=>values===undefined||values.includes(v)
const f16 = data.capacities.find(r=>r.SKU==='F16')?.['Capacity Id']
if(!f16 || dates.length<28) throw Error('Expected the portfolio F16 capacity and at least 28 calendar dates.')
const ws = data.workspaces.find(r=>r['Capacity Id']===f16)['Workspace Id']
const item = data.items.find(r=>r['Workspace Id']===ws)['Item Id']
const cases = [
  ['User Adoption / all dates',{}],
  ['Home / last 14 days',{xDays:[14]}],
  ['Workspace / F16 / 14 days',{capacityIds:[f16],xDays:[14]}],
  ['Workspace / F16 / 7 days',{capacityIds:[f16],xDays:[7]}],
  ['Workspace / Background',{capacityIds:[f16],xDays:[14],utilizationTypes:['Background']}],
  ['Workspace / specific workspace',{workspaceIds:[ws],xDays:[14]}],
  ['Workspace / specific item',{workspaceIds:[ws],itemIds:[item],xDays:[14]}],
  ['User Adoption / user filter',{userKeys:[data.users[0].TimepointUserKey]}],
  ['Daily trend / F16',{capacityIds:[f16],xDays:[14]}, {date:dates.at(-1)}, {calendarDate:true}],
]
let passed=0, failed=0
for(const [name,selection,grain={},scope={}] of cases){
  // Expected: independent filtering over JSON. Do not reuse resolveFilters for the reference.
  const wsRows=data.workspaces.filter(r=>allowed(selection.capacityIds,r['Capacity Id'])&&allowed(selection.workspaceIds,r['Workspace Id']))
  const wsIds=new Set(wsRows.map(r=>r['Workspace Id']))
  const itemRows=data.items.filter(r=>wsIds.has(r['Workspace Id'])&&allowed(selection.itemIds,r['Item Id']))
  const itemIds=new Set(itemRows.map(r=>r['Item Id']))
  const outerDates=selection.xDays?dates.slice(-selection.xDays[0]):dates
  const currentDates=grain.date?[grain.date]:outerDates
  const xDays=selection.xDays?.[0]??7
  const prevDates=(scope.calendarDate?currentDates:outerDates).map(d=>shift(d,-xDays)).filter(d=>dates.includes(d))
  const selectRows=ds=>data.facts.filter(r=>ds.includes(r['Date Key'])&&itemIds.has(r.Item)&&allowed(selection.userKeys,r.TimepointUserKey)&&allowed(selection.utilizationTypes,r['Utilization Type']))
  const rows=selectRows(currentDates), prev=selectRows(prevDates)
  const avg=divide(total(rows),currentDates.length*denominator)
  const daily=currentDates.map(d=>divide(total(rows.filter(r=>r['Date Key']===d)),denominator)).filter(v=>v!=null)
  const expected={
    'Total Operations':count(rows,'Operation Id'),
    'Total Active Users':count(rows,'TimepointUserKey'),
    'Total Workspaces':count(wsRows,'Workspace Id'),
    'Total Items':count(itemRows,'Item Id'),
    'Total CU (s)':total(rows),
    'Capacity Allowance CU (s)':currentDates.length?currentDates.length*denominator:null,
    'Average Consumption %':avg,
    'Peak Usage %':daily.length?Math.max(...daily):null,
    'Capacity Headroom %':1-(avg??0),
    'Total Operations - Previous X Days':count(prev,'Operation Id'),
    'CU Consumption % - X Days Before':divide(total(prev),prevDates.length*denominator),
  }
  const outer=resolveFilters(data,selection), current=resolveFilters(data,mergeGrain(selection,grain))
  const actual=reportMeasures(data,current,outer,grain,scope)
  const checks=Object.entries(expected).map(([metric,exp])=>{
    const got=actual[metric]
    const ok=exp===null?got===null:typeof got==='number'&&Math.abs(got-exp)<=1e-8*Math.max(1,Math.abs(exp))
    if(ok) passed++; else failed++
    return {metric,reference:exp,frontend:got,result:ok?'PASS':'FAIL'}
  })
  console.log('\n'+name)
  if(checks.some(r=>r.result==='FAIL')) console.table(checks)
  else console.log('PASS '+checks.length+' measures', '| ops:', actual['Total Operations'], '| users:',actual['Total Active Users'],'| avg:',actual['Average Consumption %']===null?'BLANK':(actual['Average Consumption %']*100).toFixed(2)+'%','| previous ops:',actual['Total Operations - Previous X Days'])
}
console.log('\nResult:',passed,'passed,',failed,'failed')
if(failed) process.exitCode=1
