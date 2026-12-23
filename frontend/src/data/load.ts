import capacities from '../../../data/synthetic/capacities.json'
import workspaces from '../../../data/synthetic/workspaces.json'
import items from '../../../data/synthetic/items.json'
import users from '../../../data/synthetic/timepoint_users.json'
import workspaceUsers from '../../../data/synthetic/workspace_users.json'
import calendar from '../../../data/synthetic/calendar.json'
import parameters from '../../../data/synthetic/x_days_parameter.json'
import bridge from '../../../data/synthetic/x_days_date_bridge.json'
import facts from '../../../data/synthetic/timepoint_interactive.json'
import { UTILIZATION_TYPES, type PortfolioData, type UtilizationType } from './types.ts'

function asUtilization(value: string): UtilizationType {
  if (value !== 'Interactive' && value !== 'Background') {
    throw new Error(`Unexpected utilization type: ${value}`)
  }
  return value
}

export function loadSyntheticPortfolio(): PortfolioData {
  const data: PortfolioData = {
    capacities,
    workspaces,
    items,
    users,
    workspaceUsers,
    calendar,
    parameters,
    bridge,
    facts: facts.map((row) => ({
      ...row,
      'Utilization Type': asUtilization(row['Utilization Type']),
    })),
  }
  const present = new Set(data.facts.map((row) => row['Utilization Type']))
  if (present.size !== UTILIZATION_TYPES.length) {
    throw new Error('Synthetic facts must include both operation types')
  }
  return data
}
