import {
  concatenate,
  daxSubtract,
  divide,
  formatIsoDate,
  isBlankOrZero,
  selectedValue,
  shiftIsoDate,
  signedChange,
} from './dax.ts'
import {
  itemIdsInWorkspaces,
  selectFacts,
  userKeysForPrincipals,
  type FilterState,
} from './filter.ts'
import type {
  FilterSelection,
  MeasureGrain,
  MeasureScope,
  PortfolioData,
  TimepointInteractive,
} from './types.ts'

const DAILY_ALLOWANCE = 16 * 86400

export interface ReportMeasures {
  'Total CU (s)': number | null
  'Capacity Allowance CU (s)': number | null
  'Average Consumption %': number | null
  'Total Operations': number | null
  'Peak Usage %': number | null
  'Capacity Headroom %': number | null
  'CU Consumption % - X Days Before': number | null
  'Total Operations - Previous X Days': number | null
  'Delta change of Consumption': number | null
  'Item Usage Status': string | null
  'Item Activity Status': string | null
  'Item Activity Status - Previous X Days': string | null
  'User Activity Status': string | null
  'User Activity Status - Previous X Days': string | null
  'User Usage Status': string | null
  'Total Operations - Previous X Days Change % Display': string | null
  'CU Consumption % - X days Change % Display': string | null
  'Peak Usage % - X Days Change % Display': string | null
  'Capacity Headroom % - X Days Change % Display': string | null
  'Show Item - Selected Workspace': number
  'Show User - Selected Workspace': number
  'i background': string
  'Peak Hour Display': string
  'Selected Capacity': string | null
  'Selected Capacity Home display': string | null
  'Selected Date Range': string
  'Selected Item display': string | null
  'Selected month': string | null
  'Selected quarter': string | null
  'Selected SKU': string | null
  'Selected Type': string | null
  'Selected user display': string | null
  'Selected User Type': string | null
  'Selected Week': string | null
  'Selected workspace display': string | null
  'Selected year': string | null
  'Selected Year Home display': string | null
  'Selected User Group': string | null
  'Total Active Users': number | null
  'Total Items': number | null
  'Total Workspaces': number | null
  'Total Operations by Workspace User': number | null
  'Comparison Period Display': string
  'Title 1 Display': string
  'Title 2 Display': string
  'Title 3 Display': string
  'Title 4 Display': string
  'User Operation Filter': number
  'Latest Refresh Time': string
  'X Days Parameter Value': number
}

function distinctCount(rows: readonly TimepointInteractive[], value: (row: TimepointInteractive) => string | number): number | null {
  if (rows.length === 0) return null
  return new Set(rows.map(value)).size
}

function sumCu(rows: readonly TimepointInteractive[]): number | null {
  if (rows.length === 0) return null
  return rows.reduce((total, row) => total + row['Total CU (s)'], 0)
}

function countRows(rows: readonly unknown[]): number | null {
  return rows.length === 0 ? null : rows.length
}

function topNames(values: Iterable<string>, limit: number, suffix: string): string | null {
  const names = [...new Set(values)].filter((value) => value !== '').sort((left, right) => left.localeCompare(right))
  if (names.length === 0) return null
  const listed = names.slice(0, limit).join(', ')
  return names.length > limit ? `${listed}${suffix}` : listed
}

export function reportMeasures(
  data: PortfolioData,
  current: FilterState,
  allSelected: FilterState,
  grain: MeasureGrain,
  scope: MeasureScope,
): ReportMeasures {
  const xDays = selectedValue(current.parameters.map((row) => row['X Days Parameter'])) ?? 7
  const calendarDates = new Set(data.calendar.map((row) => row.Date))
  const dateScope = scope.calendarDate === true
  const itemScope = scope.itemName ?? grain.itemName !== undefined
  const principalScope = scope.principalName ?? grain.principalName !== undefined

  const totalCu = () => sumCu(current.facts)
  const allowance = () => {
    const days = new Set(current.calendar.map((row) => row.Date)).size
    return days === 0 ? null : days * 16 * 86400
  }
  const averageConsumption = () => divide(totalCu(), allowance())
  const totalOperations = (rows: readonly TimepointInteractive[]) => distinctCount(rows, (row) => row['Operation Id'])
  const previousDateKeys = () => {
    if (dateScope) {
      const currentDate = selectedValue(current.calendar.map((row) => row.Date))
      return new Set(currentDate == null ? [] : [shiftIsoDate(currentDate, -xDays)])
    }
    return new Set([...allSelected.dateKeys].map((date) => shiftIsoDate(date, -xDays)))
  }
  const previousAllowance = () => {
    const count = [...previousDateKeys()].filter((date) => calendarDates.has(date)).length
    return count === 0 ? null : count * DAILY_ALLOWANCE
  }
  const previousFacts = (options: { userKeys?: Set<number>; workspaceIds?: Set<string> } = {}) =>
    selectFacts(data, {
      itemIds: options.workspaceIds
        ? itemIdsInWorkspaces(data.items, current.itemIds, options.workspaceIds)
        : current.itemIds,
      userKeys: options.userKeys ?? current.userKeys,
      dateKeys: previousDateKeys(),
      factFilters: current.factFilters,
    })
  const comparisonFacts = () =>
    previousFacts({
      workspaceIds: current.workspaceIds,
    })
  const peakUsage = (rows: readonly TimepointInteractive[], dates: Iterable<string>) => {
    let peak: number | null = null
    for (const date of dates) {
      const daily = divide(sumCu(rows.filter((row) => row['Date Key'] === date)), DAILY_ALLOWANCE)
      if (daily != null && (peak == null || daily > peak)) peak = daily
    }
    return peak
  }
  const scopedWorkspaceUsers = () =>
    grain.principalName === undefined
      ? current.workspaceUsers
      : current.workspaceUsers.filter((row) => row['User Principal Name'] === grain.principalName)
  const principalNames = () => new Set(scopedWorkspaceUsers().map((row) => row['User Principal Name']))
  const activity = (rows: readonly TimepointInteractive[]) => countRows(rows)
  const userActivityFacts = (previous: boolean) => {
    const names = principalNames()
    const workspaces = new Set(
      current.workspaceUsers
        .filter((row) => names.has(row['User Principal Name']))
        .map((row) => row['Workspace Id']),
    )
    const userKeys = userKeysForPrincipals(data.users, names, current.userKeys, false)
    if (!previous) {
      return selectFacts(data, {
        itemIds: itemIdsInWorkspaces(data.items, current.itemIds, workspaces),
        userKeys,
        dateKeys: current.dateKeys,
        factFilters: current.factFilters,
      })
    }
    return previousFacts({ userKeys, workspaceIds: workspaces })
  }
  const keptUserActivityFacts = (previous: boolean) => {
    const names = principalNames()
    const workspaces = new Set(
      current.workspaceUsers
        .filter((row) => names.has(row['User Principal Name']))
        .map((row) => row['Workspace Id']),
    )
    const userKeys = userKeysForPrincipals(data.users, names, current.userKeys, true)
    if (!previous) {
      return selectFacts(data, {
        itemIds: itemIdsInWorkspaces(data.items, current.itemIds, workspaces),
        userKeys,
        dateKeys: current.dateKeys,
        factFilters: current.factFilters,
      })
    }
    return previousFacts({ userKeys, workspaceIds: workspaces })
  }

  const operations = totalOperations(current.facts)
  const previousOperations = totalOperations(comparisonFacts())
  const consumption = averageConsumption()
  const previousConsumption = divide(sumCu(comparisonFacts()), previousAllowance())
  const peak = peakUsage(current.facts, current.dateKeys)
  const previousPeak = peakUsage(comparisonFacts(), previousDateKeys())
  const headroom = consumption == null ? 1 : 1 - consumption
  const previousHeadroom = previousConsumption == null ? 1 : 1 - previousConsumption
  const operationsChange = divide(daxSubtract(operations, previousOperations), previousOperations)
  const consumptionChange = daxSubtract(consumption, previousConsumption)
  const peakChange = daxSubtract(peak, previousPeak)
  const headroomChange = daxSubtract(headroom, previousHeadroom)

  const selectedWorkspaceIds = allSelected.workspaceIds
  const itemWorkspace = selectedValue(current.items.map((row) => row['Workspace Id']))
  const itemInSelectedWorkspace = itemWorkspace != null && selectedWorkspaceIds.has(itemWorkspace)
  const userWorkspaceIds = new Set(scopedWorkspaceUsers().map((row) => row['Workspace Id']))
  const userInSelectedWorkspace = [...userWorkspaceIds].some((id) => selectedWorkspaceIds.has(id))
  const currentItemActivity = activity(current.facts)
  const previousItemActivity = activity(previousFacts())
  const currentUserActivity = activity(userActivityFacts(false))
  const previousUserActivity = activity(userActivityFacts(true))
  const currentKeptUserActivity = activity(keptUserActivityFacts(false))
  const previousKeptUserActivity = activity(keptUserActivityFacts(true))

  const monthLabels = [...new Map(
    current.calendar.map((row) => {
      const sort = row.Year * 100 + row.Month
      return [`${row.MonthFullName}|${sort}`, { name: row.MonthFullName, sort }]
    }),
  ).values()]
    .sort((left, right) => left.sort - right.sort)
    .map((row) => row.name)
  const weeks = [...allSelected.calendar.reduce((values, row) => values.add(row.WeekNumber), new Set<number>())].sort(
    (left, right) => left - right,
  )
  const minDate = current.calendar.reduce<string | null>(
    (min, row) => (min == null || row.Date < min ? row.Date : min),
    null,
  )
  const maxDate = current.calendar.reduce<string | null>(
    (max, row) => (max == null || row.Date > max ? row.Date : max),
    null,
  )
  const latestDate = data.facts.reduce<string | null>(
    (max, row) => (max == null || row['Date Key'] > max ? row['Date Key'] : max),
    null,
  )
  const peakHour = peakHourValue(current.facts)
  const currentFactUserKey = grain.userKey ?? selectedValue(current.facts.map((row) => row.TimepointUserKey))
  const selectedPrincipalKeys = userKeysForPrincipals(
    data.users,
    new Set(allSelected.workspaceUsers.map((row) => row['User Principal Name'])),
    allSelected.userKeys,
    false,
  )

  return {
    'Total CU (s)': totalCu(),
    'Capacity Allowance CU (s)': allowance(),
    'Average Consumption %': consumption,
    'Total Operations': operations,
    'Peak Usage %': peak,
    'Capacity Headroom %': headroom,
    'CU Consumption % - X Days Before': previousConsumption,
    'Total Operations - Previous X Days': previousOperations,
    'Delta change of Consumption': consumptionChange,
    'Item Usage Status': itemStatus(itemScope && itemInSelectedWorkspace, currentItemActivity, previousItemActivity),
    'Item Activity Status': itemActivity(itemScope && itemInSelectedWorkspace, currentItemActivity, previousItemActivity),
    'Item Activity Status - Previous X Days': previousItemActivityStatus(
      itemScope && itemInSelectedWorkspace,
      currentItemActivity,
      previousItemActivity,
    ),
    'User Activity Status': userActivity(principalScope && userInSelectedWorkspace, currentUserActivity, previousUserActivity),
    'User Activity Status - Previous X Days': previousUserActivityStatus(
      principalScope && userInSelectedWorkspace,
      currentUserActivity,
      previousUserActivity,
    ),
    'User Usage Status': principalScope ? userUsage(currentKeptUserActivity, previousKeptUserActivity) : null,
    'Total Operations - Previous X Days Change % Display': signedChange(operationsChange, 2, '— 0.00%'),
    'CU Consumption % - X days Change % Display': signedChange(consumptionChange, 1, '▬ 0.00%') ?? '—',
    'Peak Usage % - X Days Change % Display': signedChange(peakChange, 2, '— 0.00%'),
    'Capacity Headroom % - X Days Change % Display': signedChange(headroomChange, 2, '— 0.00%'),
    'Show Item - Selected Workspace': itemIdsInWorkspaces(current.items, current.itemIds, selectedWorkspaceIds).size > 0 ? 1 : 0,
    'Show User - Selected Workspace': current.workspaceUsers.some((row) => selectedWorkspaceIds.has(row['Workspace Id'])) ? 1 : 0,
    'i background': '     ',
    'Peak Hour Display': peakHour == null ? ':00' : `${String(peakHour).padStart(2, '0')}:00`,
    'Selected Capacity': concatenate(sorted(current.capacities.map((row) => row['Capacity name']))),
    'Selected Capacity Home display': `Capacity: ${concatenate(sorted(current.capacities.map((row) => row['Capacity name']))) ?? ''}`,
    'Selected Date Range': `From ${minDate == null ? '' : formatIsoDate(minDate, 'MM/dd/yyyy')} to ${maxDate == null ? '' : formatIsoDate(maxDate, 'MM/dd/yyyy')}`,
    'Selected Item display': topNames(current.items.map((row) => row['Item name']), 3, ', and more in the right filter panel'),
    'Selected month': concatenate(monthLabels),
    'Selected quarter': concatenate(sorted(current.calendar.map((row) => row.Quarter))),
    'Selected SKU': `SKU: ${concatenate(sorted(current.capacities.map((row) => row.SKU))) ?? ''}`,
    'Selected Type': concatenate(sorted(current.facts.map((row) => row['Utilization Type']))),
    'Selected user display': topNames(current.users.map((row) => row.User), 7, ', and more in the right filter panel'),
    'Selected User Type': concatenate(sorted(current.users.map((row) => row['Is External User Display']))),
    'Selected Week': weekDisplay(weeks),
    'Selected workspace display': topNames(
      current.workspaces.map((row) => row['Workspace name']),
      3,
      ', and more in the right filter panel',
    ),
    'Selected year': concatenate(sorted(current.calendar.map((row) => String(row.Year)))),
    'Selected Year Home display': `Viewing data of year: ${concatenate(sorted(current.calendar.map((row) => String(row.Year)))) ?? ''}`,
    'Selected User Group': concatenate(
      [...new Set(current.users.map((row) => row['IT User Group']))].sort((left, right) => right.localeCompare(left)),
    ),
    'Total Active Users': distinctCount(current.facts, (row) => row.TimepointUserKey),
    'Total Items': current.items.length === 0 ? null : new Set(current.items.map((row) => row['Item Id'])).size,
    'Total Workspaces': current.workspaces.length === 0 ? null : new Set(current.workspaces.map((row) => row['Workspace Id'])).size,
    'Total Operations by Workspace User': totalOperations(
      selectFacts(data, {
        itemIds: itemIdsInWorkspaces(data.items, current.itemIds, new Set(current.workspaceUsers.map((row) => row['Workspace Id']))),
        userKeys: userKeysForPrincipals(data.users, principalNames(), current.userKeys, true),
        dateKeys: current.dateKeys,
        factFilters: current.factFilters,
      }),
    ),
    'Comparison Period Display': `Showing data of last ${xDays} days compared with ${xDays} days earlier data`,
    'Title 1 Display': `Consumption Change of last ${xDays} Days vs ${xDays} Days earlier`,
    'Title 2 Display': `Item & User Usage: Last ${xDays} Days vs ${xDays} Days earlier`,
    'Title 3 Display': `Change in Consumption over last ${xDays} Days vs ${xDays} Days earlier`,
    'Title 4 Display': `Number of Operation Change by Workload Category in last ${xDays} Days vs ${xDays} Days earlier`,
    'User Operation Filter': userOperationFilter(
      allSelected.principalFilterActive,
      currentFactUserKey,
      selectedPrincipalKeys,
    ),
    'Latest Refresh Time': `Latest Refresh Date: ${latestDate == null ? '' : formatIsoDate(latestDate, 'dd/MM/yyyy')}`,
    'X Days Parameter Value': xDays,
  }
}

function peakHourValue(rows: readonly TimepointInteractive[]): number | null {
  const byHour = new Map<number, Set<string>>()
  for (const row of rows) {
    const ids = byHour.get(row.Hour) ?? new Set<string>()
    ids.add(row['Operation Id'])
    byHour.set(row.Hour, ids)
  }
  let best: { hour: number; operations: number } | null = null
  for (const [hour, ids] of byHour) {
    const operations = ids.size
    if (best == null || operations > best.operations || (operations === best.operations && hour < best.hour)) {
      best = { hour, operations }
    }
  }
  return best?.hour ?? null
}

function itemStatus(visible: boolean, current: number | null, previous: number | null): string | null {
  if (!visible) return null
  if (isBlankOrZero(previous) && (current ?? 0) > 0) return 'New Usage'
  if ((previous ?? 0) > 0 && isBlankOrZero(current)) return 'No Longer Used'
  if ((previous ?? 0) > 0 && (current ?? 0) > 0) return 'Continued Usage'
  if (isBlankOrZero(previous) && isBlankOrZero(current)) return 'No Usage'
  return null
}

function itemActivity(visible: boolean, current: number | null, previous: number | null): string | null {
  if (!visible) return null
  if ((current ?? 0) > 0) return '🟢'
  if (isBlankOrZero(current) && (previous ?? 0) > 0) return '🔴'
  return '⚪'
}

function previousItemActivityStatus(visible: boolean, current: number | null, previous: number | null): string | null {
  if (!visible) return null
  if ((previous ?? 0) > 0) return '🟢'
  if (isBlankOrZero(previous) && (current ?? 0) > 0) return '🔴'
  return '⚪'
}

function userActivity(visible: boolean, current: number | null, previous: number | null): string | null {
  return itemActivity(visible, current, previous)
}

function previousUserActivityStatus(visible: boolean, current: number | null, previous: number | null): string | null {
  return previousItemActivityStatus(visible, current, previous)
}

function userUsage(current: number | null, previous: number | null): string {
  if (isBlankOrZero(previous) && (current ?? 0) > 0) return 'New User'
  if ((previous ?? 0) > 0 && (current ?? 0) > 0) return 'Returning User'
  if ((previous ?? 0) > 0 && isBlankOrZero(current)) return 'Inactive User'
  return 'No Activity'
}

function userOperationFilter(principalFiltered: boolean, userKey: number | null, selectedKeys: Set<number>): number {
  if (!principalFiltered) return 1
  return userKey != null && selectedKeys.has(userKey) ? 1 : 0
}

function weekDisplay(weeks: number[]): string | null {
  if (weeks.length === 0) return null
  const min = weeks[0]
  const max = weeks[weeks.length - 1]
  if (weeks.length === 1) return String(min)
  if (max - min + 1 === weeks.length) return `${min} to ${max}`
  return weeks.join(', ')
}

function sorted(values: readonly string[]): string[] {
  return [...new Set(values)].sort((left, right) => left.localeCompare(right))
}

export function mergeGrain(selection: FilterSelection, grain: MeasureGrain): FilterSelection {
  return {
    ...selection,
    dates: intersect(selection.dates, grain.date),
    dateFormats: intersect(selection.dateFormats, grain.dateFormat),
    years: intersect(selection.years, grain.year),
    quarters: intersect(selection.quarters, grain.quarter),
    months: intersect(selection.months, grain.month),
    monthFullNames: intersect(selection.monthFullNames, grain.monthFullName),
    weekNumbers: intersect(selection.weekNumbers, grain.weekNumber),
    yearQuarters: intersect(selection.yearQuarters, grain.yearQuarter),
    capacityIds: intersect(selection.capacityIds, grain.capacityId),
    capacityNames: intersect(selection.capacityNames, grain.capacityName),
    workspaceIds: intersect(selection.workspaceIds, grain.workspaceId),
    workspaceNames: intersect(selection.workspaceNames, grain.workspaceName),
    itemIds: intersect(selection.itemIds, grain.itemId),
    itemNames: intersect(selection.itemNames, grain.itemName),
    itemKinds: intersect(selection.itemKinds, grain.itemKind),
    userKeys: intersect(selection.userKeys, grain.userKey),
    userNames: intersect(selection.userNames, grain.userName),
    itUserGroups: intersect(selection.itUserGroups, grain.itUserGroup),
    externalUserDisplays: intersect(selection.externalUserDisplays, grain.externalUserDisplay),
    principalNames: intersect(selection.principalNames, grain.principalName),
    utilizationTypes: intersect(selection.utilizationTypes, grain.utilizationType),
    workloadCategories: intersect(selection.workloadCategories, grain.workloadCategory),
    operations: intersect(selection.operations, grain.operation),
    statuses: intersect(selection.statuses, grain.status),
    hours: intersect(selection.hours, grain.hour),
    hourGroups: intersect(selection.hourGroups, grain.hourGroup),
    factDayNames: intersect(selection.factDayNames, grain.factDayName),
  }
}

function intersect<T>(current: readonly T[] | undefined, value: T | undefined): readonly T[] | undefined {
  if (value === undefined) return current
  if (current === undefined) return [value]
  return current.includes(value) ? [value] : []
}
