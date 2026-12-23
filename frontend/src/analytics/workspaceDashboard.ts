import { resolveFilters } from '../data/filter.ts'
import { mergeGrain, reportMeasures } from '../data/measures.ts'
import type { FilterSelection, MeasureGrain, MeasureScope, PortfolioData } from '../data/types.ts'

export function buildWorkspaceDashboard(data: PortfolioData, selection: FilterSelection) {
  const filtered = resolveFilters(data, selection)
  const get = (grain: MeasureGrain = {}, scope: MeasureScope = {}) =>
    reportMeasures(data, resolveFilters(data, mergeGrain(selection, grain)), filtered, grain, scope)
  const summary = get()
  const dates = [...filtered.calendar].sort((a, b) => a.Date.localeCompare(b.Date))
  const trend = dates.map(day => {
    const measure = get({ date: day.Date }, { calendarDate: true })
    return {
      date: day.Date,
      current: measure['Average Consumption %'],
      previous: measure['CU Consumption % - X Days Before'],
    }
  })
  const workspaces = filtered.workspaces.map(workspace => {
    const measure = get({ workspaceId: workspace['Workspace Id'] })
    return {
      id: workspace['Workspace Id'], name: workspace['Workspace name'],
      consumption: measure['Average Consumption %'],
      previous: measure['CU Consumption % - X Days Before'],
      delta: measure['Delta change of Consumption'],
      cu: measure['Total CU (s)'],
      operations: measure['Total Operations'],
    }
  }).filter(row => row.consumption != null || row.previous != null)
  workspaces.sort((a, b) => (b.cu ?? 0) - (a.cu ?? 0))

  const workloadNames = [...new Set(data.facts.map(row => row['Workload Category']))].sort()
  const workloads = workloadNames.map(name => {
    const measure = get({ workloadCategory: name })
    return { name, current: measure['Total Operations'], previous: measure['Total Operations - Previous X Days'] }
  }).filter(row => row.current != null || row.previous != null)
    .sort((a, b) => (b.current ?? 0) - (a.current ?? 0))

  const items = filtered.items.map(item => {
    const measure = get({ itemId: item['Item Id'] }, { itemName: true })
    return {
      id: item['Item Id'], name: item['Item name'], kind: item['Item kind'],
      current: measure['Item Activity Status'], previous: measure['Item Activity Status - Previous X Days'],
      status: measure['Item Usage Status'], consumption: measure['Average Consumption %'],
      operations: measure['Total Operations'],
    }
  }).filter(row => row.status != null)
    .sort((a, b) => (b.consumption ?? 0) - (a.consumption ?? 0))

  const usersInScope = new Set(filtered.users.map(user => user.User))
  const principals = [...new Set(filtered.workspaceUsers.map(user => user['User Principal Name']))]
    .filter(user => usersInScope.has(user))
  const users = principals.map(name => {
    const measure = get({ principalName: name }, { principalName: true })
    return {
      name, current: measure['User Activity Status'], previous: measure['User Activity Status - Previous X Days'],
      status: measure['User Usage Status'], operations: measure['Total Operations by Workspace User'],
    }
  }).filter(row => row.status != null)
    .sort((a, b) => (b.operations ?? 0) - (a.operations ?? 0))

  const itemsById = new Map(data.items.map(item => [item['Item Id'], item['Item name']]))
  const usersByKey = new Map(data.users.map(user => [user.TimepointUserKey, user.User]))
  const operations = [...filtered.facts].sort((a,b) => b['Total CU (s)'] - a['Total CU (s)'])
    .map(row => ({
      id: row['Operation Id'],
      operation: row.Operation,
      itemId: row.Item,
      item: itemsById.get(row.Item) ?? row.Item,
      user: usersByKey.get(row.TimepointUserKey) ?? String(row.TimepointUserKey),
      cu: row['Total CU (s)'],
      duration: row['Duration (s)'],
      status: row.Status,
      type: row['Utilization Type'],
      date: row['Date Key'],
    }))
  return { summary, trend, workspaces, workloads, items, users, operations }
}
