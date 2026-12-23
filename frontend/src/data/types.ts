export const UTILIZATION_TYPES = ['Interactive', 'Background'] as const

export type UtilizationType = (typeof UTILIZATION_TYPES)[number]

export interface Capacity {
  'Capacity Id': string
  'Capacity name': string
  SKU: string
}

export interface Workspace {
  'Workspace Id': string
  'Workspace name': string
  'Capacity Id': string
}

export interface Item {
  'Item Id': string
  'Item name': string
  'Item kind': string
  'Workspace Id': string
  'Capacity Id': string
  'Item URL': string
}

export interface TimepointUser {
  TimepointUserKey: number
  User: string
  'IT User Group': string
  'Is External User Display': string
}

export interface WorkspaceUser {
  'Workspace Id': string
  'User Principal Name': string
  'Principal Type': string
  Role: string
  Source: string
}

export interface CalendarDay {
  Date: string
  Year: number
  Quarter: string
  Month: number
  MonthFullName: string
  WeekNumber: number
  'Year Quarter': string
  'Day Name': string
  'Day Sort': number
  'Date Format': string
}

export interface XDaysParameter {
  'X Days Parameter': number
}

export interface XDaysDateBridge {
  'X Days Parameter': number
  'Bridge Date': string
}

export interface TimepointInteractive {
  'Operation Id': string
  Item: string
  TimepointUserKey: number
  'Date Key': string
  'Operation start time': string
  'Operation end time': string
  Status: string
  Operation: string
  'Duration (s)': number
  'Total CU (s)': number
  'Timepoint CU (s)': number
  Hour: number
  'Hour Group': string
  'Hour Group Sort': number
  'Utilization Type': UtilizationType
  'Workload Category': string
  'Day Name': string
  'Day Sort': number
}

export interface PortfolioData {
  capacities: Capacity[]
  workspaces: Workspace[]
  items: Item[]
  users: TimepointUser[]
  workspaceUsers: WorkspaceUser[]
  calendar: CalendarDay[]
  parameters: XDaysParameter[]
  bridge: XDaysDateBridge[]
  facts: TimepointInteractive[]
}

/** Outer slicer context. An omitted field is unfiltered; an empty list filters to nothing. */
export interface FilterSelection {
  capacityIds?: readonly string[]
  capacityNames?: readonly string[]
  workspaceIds?: readonly string[]
  workspaceNames?: readonly string[]
  itemIds?: readonly string[]
  itemNames?: readonly string[]
  itemKinds?: readonly string[]
  userKeys?: readonly number[]
  userNames?: readonly string[]
  itUserGroups?: readonly string[]
  externalUserDisplays?: readonly string[]
  principalNames?: readonly string[]
  dates?: readonly string[]
  dateFormats?: readonly string[]
  years?: readonly number[]
  quarters?: readonly string[]
  months?: readonly number[]
  monthFullNames?: readonly string[]
  weekNumbers?: readonly number[]
  yearQuarters?: readonly string[]
  utilizationTypes?: readonly UtilizationType[]
  workloadCategories?: readonly string[]
  operations?: readonly string[]
  statuses?: readonly string[]
  hours?: readonly number[]
  hourGroups?: readonly string[]
  factDayNames?: readonly string[]
  xDays?: readonly number[]
}

/**
 * Visual row context. This is not an outer slicer filter.
 * `calendarDate` must be set only when the visual groups by Calendar[Date];
 * a Date Format category does not make that column in scope.
 */
export interface MeasureGrain {
  date?: string
  dateFormat?: string
  year?: number
  quarter?: string
  month?: number
  monthFullName?: string
  weekNumber?: number
  yearQuarter?: string
  capacityId?: string
  capacityName?: string
  workspaceId?: string
  workspaceName?: string
  itemId?: string
  itemName?: string
  itemKind?: string
  userKey?: number
  userName?: string
  itUserGroup?: string
  externalUserDisplay?: string
  principalName?: string
  utilizationType?: UtilizationType
  workloadCategory?: string
  operation?: string
  status?: string
  hour?: number
  hourGroup?: string
  factDayName?: string
}

export interface MeasureScope {
  calendarDate?: boolean
  itemName?: boolean
  principalName?: boolean
}
