import type {
  CalendarDay,
  FilterSelection,
  Item,
  PortfolioData,
  TimepointInteractive,
  TimepointUser,
  UtilizationType,
  Workspace,
  WorkspaceUser,
  XDaysDateBridge,
  XDaysParameter,
} from './types.ts'

export interface FactColumnFilters {
  utilizationTypes: Set<UtilizationType> | null
  workloadCategories: Set<string> | null
  operations: Set<string> | null
  statuses: Set<string> | null
  hours: Set<number> | null
  hourGroups: Set<string> | null
  dayNames: Set<string> | null
}

export interface FilterState {
  capacities: CapacityRows
  workspaces: Workspace[]
  items: Item[]
  users: TimepointUser[]
  workspaceUsers: WorkspaceUser[]
  calendar: CalendarDay[]
  parameters: XDaysParameter[]
  bridge: XDaysDateBridge[]
  facts: TimepointInteractive[]
  capacityIds: Set<string>
  workspaceIds: Set<string>
  itemIds: Set<string>
  userKeys: Set<number>
  dateKeys: Set<string>
  principalNames: Set<string>
  principalFilterActive: boolean
  parameterFilterActive: boolean
  factFilters: FactColumnFilters
}

type CapacityRows = PortfolioData['capacities']

function picked<T>(values: readonly T[] | undefined, all: readonly T[]): Set<T> {
  return new Set(values ?? all)
}

function columnFilter<T>(values: readonly T[] | undefined): Set<T> | null {
  return values === undefined ? null : new Set(values)
}

function matchesFact(row: TimepointInteractive, filters: FactColumnFilters): boolean {
  return (
    (filters.utilizationTypes === null || filters.utilizationTypes.has(row['Utilization Type'])) &&
    (filters.workloadCategories === null || filters.workloadCategories.has(row['Workload Category'])) &&
    (filters.operations === null || filters.operations.has(row.Operation)) &&
    (filters.statuses === null || filters.statuses.has(row.Status)) &&
    (filters.hours === null || filters.hours.has(row.Hour)) &&
    (filters.hourGroups === null || filters.hourGroups.has(row['Hour Group'])) &&
    (filters.dayNames === null || filters.dayNames.has(row['Day Name']))
  )
}

export function resolveFilters(data: PortfolioData, selection: FilterSelection = {}): FilterState {
  const capacities = data.capacities.filter(
    (row) =>
      picked(selection.capacityIds, data.capacities.map((item) => item['Capacity Id'])).has(row['Capacity Id']) &&
      picked(selection.capacityNames, data.capacities.map((item) => item['Capacity name'])).has(row['Capacity name']),
  )
  const capacityIds = new Set(capacities.map((row) => row['Capacity Id']))

  let workspaces = data.workspaces.filter(
    (row) =>
      capacityIds.has(row['Capacity Id']) &&
      picked(selection.workspaceIds, data.workspaces.map((item) => item['Workspace Id'])).has(row['Workspace Id']) &&
      picked(selection.workspaceNames, data.workspaces.map((item) => item['Workspace name'])).has(row['Workspace name']),
  )
  let workspaceIds = new Set(workspaces.map((row) => row['Workspace Id']))

  const principalFilterActive = selection.principalNames !== undefined
  const selectedPrincipals = picked(
    selection.principalNames,
    data.workspaceUsers.map((row) => row['User Principal Name']),
  )
  let workspaceUsers = data.workspaceUsers.filter(
    (row) => workspaceIds.has(row['Workspace Id']) && selectedPrincipals.has(row['User Principal Name']),
  )
  if (principalFilterActive) {
    workspaceIds = new Set(workspaceUsers.map((row) => row['Workspace Id']))
    workspaces = workspaces.filter((row) => workspaceIds.has(row['Workspace Id']))
    workspaceUsers = workspaceUsers.filter((row) => workspaceIds.has(row['Workspace Id']))
  }

  const items = data.items.filter(
    (row) =>
      workspaceIds.has(row['Workspace Id']) &&
      picked(selection.itemIds, data.items.map((item) => item['Item Id'])).has(row['Item Id']) &&
      picked(selection.itemNames, data.items.map((item) => item['Item name'])).has(row['Item name']) &&
      picked(selection.itemKinds, data.items.map((item) => item['Item kind'])).has(row['Item kind']),
  )
  const users = data.users.filter(
    (row) =>
      picked(selection.userKeys, data.users.map((item) => item.TimepointUserKey)).has(row.TimepointUserKey) &&
      picked(selection.userNames, data.users.map((item) => item.User)).has(row.User) &&
      picked(selection.itUserGroups, data.users.map((item) => item['IT User Group'])).has(row['IT User Group']) &&
      picked(
        selection.externalUserDisplays,
        data.users.map((item) => item['Is External User Display']),
      ).has(row['Is External User Display']),
  )

  const parameterFilterActive = selection.xDays !== undefined
  const parameters = data.parameters.filter((row) =>
    picked(selection.xDays, data.parameters.map((item) => item['X Days Parameter'])).has(row['X Days Parameter']),
  )
  const parameterValues = new Set(parameters.map((row) => row['X Days Parameter']))
  let calendar = data.calendar.filter((row) => {
    if (selection.dates && !selection.dates.includes(row.Date)) return false
    if (selection.dateFormats && !selection.dateFormats.includes(row['Date Format'])) return false
    if (selection.years && !selection.years.includes(row.Year)) return false
    if (selection.quarters && !selection.quarters.includes(row.Quarter)) return false
    if (selection.months && !selection.months.includes(row.Month)) return false
    if (selection.monthFullNames && !selection.monthFullNames.includes(row.MonthFullName)) return false
    if (selection.weekNumbers && !selection.weekNumbers.includes(row.WeekNumber)) return false
    if (selection.yearQuarters && !selection.yearQuarters.includes(row['Year Quarter'])) return false
    return true
  })
  if (parameterFilterActive) {
    const bridgeDates = new Set(
      data.bridge
        .filter((row) => parameterValues.has(row['X Days Parameter']))
        .map((row) => row['Bridge Date']),
    )
    calendar = calendar.filter((row) => bridgeDates.has(row.Date))
  }

  const dateKeys = new Set(calendar.map((row) => row.Date))
  const calendarFiltered = calendar.length !== data.calendar.length
  const bridge =
    parameterFilterActive || calendarFiltered
      ? data.bridge.filter(
          (row) => dateKeys.has(row['Bridge Date']) && parameterValues.has(row['X Days Parameter']),
        )
      : data.bridge
  const factFilters: FactColumnFilters = {
    utilizationTypes: columnFilter(selection.utilizationTypes),
    workloadCategories: columnFilter(selection.workloadCategories),
    operations: columnFilter(selection.operations),
    statuses: columnFilter(selection.statuses),
    hours: columnFilter(selection.hours),
    hourGroups: columnFilter(selection.hourGroups),
    dayNames: columnFilter(selection.factDayNames),
  }
  const itemIds = new Set(items.map((row) => row['Item Id']))
  const userKeys = new Set(users.map((row) => row.TimepointUserKey))
  const facts = data.facts.filter(
    (row) =>
      itemIds.has(row.Item) &&
      userKeys.has(row.TimepointUserKey) &&
      dateKeys.has(row['Date Key']) &&
      matchesFact(row, factFilters),
  )

  return {
    capacities,
    workspaces,
    items,
    users,
    workspaceUsers,
    calendar,
    parameters,
    bridge,
    facts,
    capacityIds,
    workspaceIds,
    itemIds,
    userKeys,
    dateKeys,
    principalNames: new Set(workspaceUsers.map((row) => row['User Principal Name'])),
    principalFilterActive,
    parameterFilterActive,
    factFilters,
  }
}

export interface FactQuery {
  itemIds: Set<string>
  userKeys: Set<number>
  dateKeys: Set<string>
  factFilters: FactColumnFilters
}

export function selectFacts(data: PortfolioData, query: FactQuery): TimepointInteractive[] {
  return data.facts.filter(
    (row) =>
      query.itemIds.has(row.Item) &&
      query.userKeys.has(row.TimepointUserKey) &&
      query.dateKeys.has(row['Date Key']) &&
      matchesFact(row, query.factFilters),
  )
}

export function itemIdsInWorkspaces(items: readonly Item[], itemIds: Set<string>, workspaceIds: Set<string>): Set<string> {
  return new Set(
    items
      .filter((row) => itemIds.has(row['Item Id']) && workspaceIds.has(row['Workspace Id']))
      .map((row) => row['Item Id']),
  )
}

export function userKeysForPrincipals(
  users: readonly TimepointUser[],
  principalNames: Set<string>,
  existingUserKeys: Set<number>,
  keepFilters: boolean,
): Set<number> {
  const mapped = new Set(
    users.filter((row) => principalNames.has(row.User)).map((row) => row.TimepointUserKey),
  )
  if (!keepFilters) return mapped
  return new Set([...mapped].filter((key) => existingUserKeys.has(key)))
}
