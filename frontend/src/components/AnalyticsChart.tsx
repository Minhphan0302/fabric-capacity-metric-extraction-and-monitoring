import ReactECharts from 'echarts-for-react'
import type { EChartsOption } from 'echarts'

export interface ChartSelection {
  name?: string
  dataIndex?: number
  seriesName?: string
}

interface Props {
  option: EChartsOption
  height?: number
  onSelect?: (selection: ChartSelection) => void
  empty?: boolean
}

export default function AnalyticsChart({ option, height = 260, onSelect, empty }: Props) {
  if (empty) return <div className="chart-empty" style={{minHeight: height}}>No matching data</div>
  return <ReactECharts
    option={option}
    notMerge
    lazyUpdate
    style={{ height, width: '100%' }}
    onEvents={onSelect ? { click: onSelect } : undefined}
    opts={{ renderer: 'canvas' }}
  />
}
