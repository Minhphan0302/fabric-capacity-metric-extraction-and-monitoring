import { resolveFilters, type FilterState } from './filter.ts'
import { mergeGrain, reportMeasures, type ReportMeasures } from './measures.ts'
import type { FilterSelection, MeasureGrain, MeasureScope, PortfolioData } from './types.ts'

export interface PortfolioQuery {
  data: PortfolioData
  selection: FilterSelection
  filters: FilterState
  measures(grain?: MeasureGrain, scope?: MeasureScope): ReportMeasures
}

export function createPortfolioQuery(data: PortfolioData, selection: FilterSelection = {}): PortfolioQuery {
  const filters = resolveFilters(data, selection)
  return {
    data,
    selection,
    filters,
    measures(grain: MeasureGrain = {}, scope: MeasureScope = {}) {
      const current = resolveFilters(data, mergeGrain(selection, grain))
      return reportMeasures(data, current, filters, grain, scope)
    },
  }
}

export { loadSyntheticPortfolio } from './load.ts'
export { resolveFilters } from './filter.ts'
export type { ReportMeasures } from './measures.ts'
export type {
  CalendarDay,
  Capacity,
  FilterSelection,
  Item,
  MeasureGrain,
  MeasureScope,
  PortfolioData,
  TimepointInteractive,
  TimepointUser,
  UtilizationType,
  Workspace,
  WorkspaceUser,
  XDaysDateBridge,
  XDaysParameter,
} from './types.ts'
