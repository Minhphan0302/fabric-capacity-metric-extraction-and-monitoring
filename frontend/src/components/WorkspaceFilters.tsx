import { useEffect } from 'react'
import { X } from 'lucide-react'
import type { FilterSelection, PortfolioData, UtilizationType } from '../data/types.ts'

interface Props {
  data: PortfolioData
  selection: FilterSelection
  onChange: (patch: Partial<FilterSelection>) => void
  onClose: () => void
  onReset: () => void
}

interface Choice { value: string; label: string }
interface SelectProps { label: string; value?: string; options: Choice[]; onChange: (value: string) => void }
export function FilterSelect({ label, value = '', options, onChange }: SelectProps) {
  return <label className="analytics-field">
    <span>{label}</span>
    <select value={value} onChange={event => onChange(event.target.value)}>
      <option value="">All</option>
      {options.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  </label>
}

const choice = (values: string[]): Choice[] => [...new Set(values)].sort().map(value => ({value, label: value}))
const one = (value: string) => value ? [value] : undefined

export default function WorkspaceFilters({data, selection, onChange, onClose, onReset}: Props) {
  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', key)
    return () => { document.body.style.overflow = previous; window.removeEventListener('keydown', key) }
  }, [onClose])

  const workspaces = data.workspaces.filter(row => !selection.capacityIds || selection.capacityIds.includes(row['Capacity Id']))
  const workspaceIds = new Set(workspaces.map(row => row['Workspace Id']))
  const items = data.items.filter(row => workspaceIds.has(row['Workspace Id']) && (!selection.workspaceIds || selection.workspaceIds.includes(row['Workspace Id'])))
  const days = data.bridge.filter(row => row['X Days Parameter'] === (selection.xDays?.[0] ?? 14)).map(row => row['Bridge Date']).sort()
  return <>
    <button className="drawer-backdrop" aria-label="Close filters" onClick={onClose}/>
    <aside className="analytics-drawer" role="dialog" aria-modal="true" aria-label="Workspace filters">
      <div className="drawer-heading"><div><h2>Filter options</h2><p>Changes apply immediately.</p></div><button className="icon-button" onClick={onClose} aria-label="Close filters"><X size={20}/></button></div>
      <div className="drawer-fields">
        <FilterSelect label="Workspace" value={selection.workspaceIds?.[0]} options={workspaces.map(row => ({value: row['Workspace Id'], label: row['Workspace name']}))} onChange={v => onChange({workspaceIds: one(v), itemIds: undefined})}/>
        <FilterSelect label="Item" value={selection.itemIds?.[0]} options={items.map(row => ({value: row['Item Id'], label: row['Item name']}))} onChange={v => onChange({itemIds: one(v)})}/>
        <FilterSelect label="Utilization type" value={selection.utilizationTypes?.[0]} options={choice(['Interactive','Background'])} onChange={v => onChange({utilizationTypes: v ? [v as UtilizationType] : undefined})}/>
        <FilterSelect label="IT user group" value={selection.itUserGroups?.[0]} options={choice(data.users.map(row => row['IT User Group']))} onChange={v => onChange({itUserGroups: one(v)})}/>
        <FilterSelect label="User type" value={selection.externalUserDisplays?.[0]} options={choice(data.users.map(row => row['Is External User Display']))} onChange={v => onChange({externalUserDisplays: one(v)})}/>
        <FilterSelect label="User" value={selection.userNames?.[0]} options={choice(data.users.map(row => row.User))} onChange={v => onChange({userNames: one(v), principalNames: undefined})}/>
        <FilterSelect label="Workload category" value={selection.workloadCategories?.[0]} options={choice(data.facts.map(row => row['Workload Category']))} onChange={v => onChange({workloadCategories: one(v)})}/>
        <FilterSelect label="Day in selected period" value={selection.dates?.[0]} options={choice(days)} onChange={v => onChange({dates: one(v)})}/>
      </div>
      <div className="drawer-footer"><button className="analytics-button" onClick={onReset}>Reset filters</button><button className="analytics-button primary" onClick={onClose}>Done</button></div>
    </aside>
  </>
}
