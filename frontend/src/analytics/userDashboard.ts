import { resolveFilters } from '../data/filter.ts'
import { reportMeasures } from '../data/measures.ts'
import type { FilterSelection, PortfolioData, TimepointInteractive } from '../data/types.ts'

const distinct = (rows: readonly TimepointInteractive[], key: (row: TimepointInteractive) => string | number) =>
  new Set(rows.map(key)).size
const activeUsers = (rows: readonly TimepointInteractive[]) => distinct(rows, row => row.TimepointUserKey)
const operations = (rows: readonly TimepointInteractive[]) => distinct(rows, row => row['Operation Id'])
const weekdays = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
const hourGroups = Array.from({length:8},(_,i) => `${String(i*3).padStart(2,'0')}:00–${String(i*3+2).padStart(2,'0')}:59`)

export function buildUserDashboard(data: PortfolioData, selection: FilterSelection) {
  const f = resolveFilters(data, selection)
  const summary = reportMeasures(data, f, f, {}, {})
  const itemToWorkspace = new Map(data.items.map(row => [row['Item Id'], row['Workspace Id']]))
  const userNames = new Map(data.users.map(row => [row.TimepointUserKey, row.User]))
  const dates = new Map(data.calendar.map(row => [row.Date,row]))
  const workspaceRanks = f.workspaces.map(row => {
    const facts = f.facts.filter(fact => itemToWorkspace.get(fact.Item) === row['Workspace Id'])
    return {id:row['Workspace Id'],name:row['Workspace name'],users:activeUsers(facts),operations:operations(facts)}
  }).filter(row => row.operations > 0).sort((a,b)=>b.users-a.users)
  const itemRanks = f.items.map(row => {
    const facts = f.facts.filter(fact => fact.Item === row['Item Id'])
    return {id:row['Item Id'],name:row['Item name'],users:activeUsers(facts)}
  }).filter(row=>row.users>0).sort((a,b)=>b.users-a.users)
  const trend = [...f.calendar].sort((a,b)=>a.Date.localeCompare(b.Date)).map(day=>({
    date:day.Date, users:activeUsers(f.facts.filter(row=>row['Date Key']===day.Date))
  }))
  const heat = weekdays.flatMap((_,day)=>hourGroups.map((_,hour)=>[
    hour,day,operations(f.facts.filter(row=>row['Day Sort']===day+1&&row['Hour Group Sort']===hour+1))
  ]))
  const groups = new Map<string, {quarter:string;month:string;user:string;userKey:number;rows:TimepointInteractive[]}>()
  for (const row of f.facts) {
    const d = dates.get(row['Date Key'])
    if (!d) continue
    const id = `${d.Year}-${d.Month}-${row.TimepointUserKey}`
    let group = groups.get(id)
    if (!group) {
      group = {quarter:d['Year Quarter'],month:d.MonthFullName,user:userNames.get(row.TimepointUserKey) ?? String(row.TimepointUserKey),userKey:row.TimepointUserKey,rows:[]}
      groups.set(id,group)
    }
    group.rows.push(row)
  }
  const detail = [...groups.entries()].map(([id,g])=>({
    id,quarter:g.quarter,month:g.month,user:g.user,userKey:g.userKey,
    operations:operations(g.rows),days:distinct(g.rows,r=>r['Date Key']),
  })).sort((a,b)=>b.operations-a.operations)
  return {summary,workspaceRanks,itemRanks,trend,heat,weekdays,hourGroups,detail}
}
