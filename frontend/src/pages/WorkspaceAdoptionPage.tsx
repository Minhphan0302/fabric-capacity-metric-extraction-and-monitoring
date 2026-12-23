import { useCallback, useMemo, useState } from 'react'
import { Activity, BarChart3, CalendarDays, Gauge, SlidersHorizontal, Zap, X } from 'lucide-react'
import type { EChartsOption } from 'echarts'
import ReportShell from '../components/ReportShell.tsx'
import AnalyticsChart from '../components/AnalyticsChart.tsx'
import AnalyticsTable from '../components/AnalyticsTable.tsx'
import WorkspaceFilters from '../components/WorkspaceFilters.tsx'
import { loadSyntheticPortfolio, type FilterSelection } from '../data/index.ts'
import { buildWorkspaceDashboard } from '../analytics/workspaceDashboard.ts'
import './WorkspaceAdoptionPage.css'

const data = loadSyntheticPortfolio()
const defaultCapacityId = data.capacities.find(row => row.SKU === 'F16')?.['Capacity Id']
const defaultSelection: FilterSelection = { xDays: [14], capacityIds: defaultCapacityId ? [defaultCapacityId] : undefined }
const fmt = new Intl.NumberFormat('en-US', {maximumFractionDigits: 0})
const num = (value: number | null) => value == null ? '—' : fmt.format(value)
const pct = (value: number | null) => value == null ? '—' : (value * 100).toFixed(2) + '%'
const dateLabel = (value: string) => new Date(value + 'T00:00:00Z').toLocaleDateString('en-GB', {day:'numeric', month:'short', timeZone:'UTC'})
const palette = ['#23887c','#5296b0','#727fc0','#d49c52','#789a76','#9d8baf','#6a9eb0','#c37c61','#81a9a4','#a1b4be']
const chartText = '#60767c'
const base: EChartsOption = { color: palette, textStyle: {fontFamily: 'Arial, sans-serif', fontSize:11, color:chartText}, animationDuration:280 }
const axes = { axisLine:{lineStyle:{color:'#dce6e7'}}, axisTick:{show:false}, axisLabel:{color:chartText}, splitLine:{lineStyle:{color:'#eaf0f1'}} }
const barGrid = { left: 12, right: 24, top: 30, bottom: 8, containLabel: true }

function StatusDot({value}: {value:string | null}) {
  const active = value === '🟢'
  const inactive = value === '🔴'
  const title = active ? 'Active' : inactive ? 'Inactive' : 'No activity'
  return <span className={'activity-dot ' + (active ? 'yes' : inactive ? 'no' : 'none')} title={title} aria-label={title}/>
}
function StatusTag({value}: {value:string | null}) {
  const lower = value?.toLowerCase() ?? ''
  const tone = /inactive|no longer|failed|cancelled|stopped/.test(lower) ? 'negative' : /new/.test(lower) ? 'new' : /success|returning|continued/.test(lower) ? 'positive' : 'neutral'
  return <span className={'status-tag ' + tone}>{value ?? '—'}</span>
}

export default function WorkspaceAdoptionPage() {
  const [selection,setSelection] = useState<FilterSelection>(defaultSelection)
  const [drawer,setDrawer] = useState(false)
  const closeDrawer = useCallback(() => setDrawer(false),[])
  const update = useCallback((patch: Partial<FilterSelection>) => setSelection(previous => ({...previous,...patch})),[])
  const reset = useCallback(() => setSelection(defaultSelection),[])
  const dashboard = useMemo(() => buildWorkspaceDashboard(data,selection),[selection])
  const {summary,trend,workspaces,workloads,items,users,operations} = dashboard
  const days = selection.xDays?.[0] ?? 14

  const selectWorkspace = (id:string) => update({workspaceIds:selection.workspaceIds?.[0] === id ? undefined : [id],itemIds:undefined})
  const selectItem = (id:string) => update({itemIds:selection.itemIds?.[0] === id ? undefined : [id]})
  const selectUser = (name:string) => {
    const same = selection.userNames?.[0] === name
    update({userNames:same ? undefined : [name],principalNames:undefined})
  }
  const selectDay = (date:string) => update({dates:selection.dates?.[0] === date ? undefined : [date]})
  const selectWorkload = (name:string) => update({workloadCategories:selection.workloadCategories?.[0] === name ? undefined : [name]})
  const capacity = data.capacities.find(row => row['Capacity Id'] === selection.capacityIds?.[0])

  const activeFilters: {key: keyof FilterSelection; label:string}[] = []
  if (selection.workspaceIds?.length) activeFilters.push({key:'workspaceIds',label:data.workspaces.find(row=>row['Workspace Id']===selection.workspaceIds?.[0])?.['Workspace name'] ?? selection.workspaceIds[0]})
  if (selection.itemIds?.length) activeFilters.push({key:'itemIds',label:data.items.find(row=>row['Item Id']===selection.itemIds?.[0])?.['Item name'] ?? selection.itemIds[0]})
  if (selection.userNames?.length) activeFilters.push({key:'userNames',label:selection.userNames[0]})
  if (selection.utilizationTypes?.length) activeFilters.push({key:'utilizationTypes',label:selection.utilizationTypes[0]})
  if (selection.itUserGroups?.length) activeFilters.push({key:'itUserGroups',label:selection.itUserGroups[0]})
  if (selection.externalUserDisplays?.length) activeFilters.push({key:'externalUserDisplays',label:selection.externalUserDisplays[0]})
  if (selection.workloadCategories?.length) activeFilters.push({key:'workloadCategories',label:selection.workloadCategories[0]})
  if (selection.dates?.length) activeFilters.push({key:'dates',label:dateLabel(selection.dates[0])})

  const stats = [
    {name:'Total operations', value:num(summary['Total Operations']), change:summary['Total Operations - Previous X Days Change % Display'], icon:Activity},
    {name:'Average consumption',value:pct(summary['Average Consumption %']),change:summary['CU Consumption % - X days Change % Display'],icon:Gauge},
    {name:'Peak usage',value:pct(summary['Peak Usage %']),change:summary['Peak Usage % - X Days Change % Display'],icon:Zap},
    {name:'Capacity headroom',value:summary['Total CU (s)'] == null ? '—' : pct(summary['Capacity Headroom %']),change:summary['Capacity Headroom % - X Days Change % Display'],icon:BarChart3},
  ]

  const lineOption: EChartsOption = {
    ...base, color:['#23887c','#5296b0'],
    tooltip:{trigger:'axis', valueFormatter:(value) => typeof value === 'number' ? value.toFixed(2)+'%' : '—'},
    legend:{top:0,right:8,textStyle:{color:chartText,fontSize:11}},
    grid:{left:14,right:20,top:37,bottom:10,containLabel:true},
    xAxis:{...axes,type:'category',data:trend.map(row=>dateLabel(row.date)),boundaryGap:false,axisLabel:{color:chartText,hideOverlap:true}},
    yAxis:{...axes,type:'value',axisLabel:{color:chartText,formatter:'{value}%'}},
    series:[
      {name:'Current',type:'line',data:trend.map(row=>row.current == null ? null : row.current*100),smooth:true,symbolSize:6,lineStyle:{width:2.5},areaStyle:{color:'rgba(35,136,124,0.11)'}},
      {name:'Earlier',type:'line',data:trend.map(row=>row.previous == null ? null : row.previous*100),smooth:true,symbolSize:5,lineStyle:{type:'dashed',width:1.8}},
    ],
  }
  const pieRows = workspaces.filter(row=>(row.cu ?? 0)>0)
  const donutOption:EChartsOption = {
    ...base,
    tooltip:{trigger:'item',formatter:'{b}<br/>{d}% of total CU'},
    legend:{orient:'horizontal',bottom:0,type:'scroll',textStyle:{color:chartText,fontSize:10}},
    series:[{type:'pie',radius:['43%','70%'],center:['50%','43%'],data:pieRows.map(row=>({name:row.name,value:row.cu ?? 0})),label:{show:false},itemStyle:{borderColor:'#fff',borderWidth:2,borderRadius:4},emphasis:{scaleSize:5}}],
  }
  const deltaRows = [...workspaces].filter(row=>row.delta != null)
    .sort((a,b)=>Math.abs(b.delta ?? 0)-Math.abs(a.delta ?? 0)).slice(0,10).reverse()
  const deltaOption:EChartsOption = {
    ...base, grid:barGrid, tooltip:{trigger:'axis',valueFormatter:value=>typeof value==='number' ? value.toFixed(2)+' pp' : '—'},
    xAxis:{...axes,type:'value',axisLabel:{color:chartText,formatter:'{value} pp'}},
    yAxis:{...axes,type:'category',data:deltaRows.map(row=>row.name),axisLabel:{color:chartText,width:120,overflow:'truncate'}},
    series:[{name:'Change (percentage points)',type:'bar',barMaxWidth:17,data:deltaRows.map(row=>({value:(row.delta ?? 0)*100,itemStyle:{color:(row.delta ?? 0)>=0?'#cc8551':'#23887c',borderRadius:3}}))}],
  }
  const workloadRows = [...workloads].reverse()
  const workloadOption:EChartsOption = {
    ...base,color:['#8faebd','#23887c'],legend:{top:0,right:0,textStyle:{fontSize:11,color:chartText}},
    tooltip:{trigger:'axis'},grid:barGrid,
    xAxis:{...axes,type:'value'},yAxis:{...axes,type:'category',data:workloadRows.map(row=>row.name),axisLabel:{color:chartText,width:126,overflow:'truncate'}},
    series:[{name:'Earlier',type:'bar',barMaxWidth:11,data:workloadRows.map(row=>row.previous ?? 0),itemStyle:{borderRadius:2}},{name:'Current',type:'bar',barMaxWidth:11,data:workloadRows.map(row=>row.current ?? 0),itemStyle:{borderRadius:2}}],
  }

  return <ReportShell title="Workspace Adoption" description="Analyze workload consumption, operation trends and item adoption.">
    <div className="analytics-toolbar">
      <div className="toolbar-fields">
        <label className="analytics-field compact"><span>Capacity</span><select value={selection.capacityIds?.[0] ?? ''} onChange={e=>update({capacityIds:e.target.value?[e.target.value]:undefined,workspaceIds:undefined,itemIds:undefined})}><option value="">All capacities</option>{data.capacities.map(row=><option key={row['Capacity Id']} value={row['Capacity Id']}>{row['Capacity name']} · {row.SKU}</option>)}</select></label>
        <label className="analytics-field compact"><span>Compare periods</span><select value={days} onChange={e=>update({xDays:[Number(e.target.value)],dates:undefined})}>{data.parameters.map(row=><option key={row['X Days Parameter']} value={row['X Days Parameter']}>Last {row['X Days Parameter']} days</option>)}</select></label>
      </div>
      <div className="toolbar-actions"><button className="analytics-button" onClick={reset}>Reset</button><button className="analytics-button primary" onClick={()=>setDrawer(true)}><SlidersHorizontal size={16}/> Filters{activeFilters.length? ' ('+activeFilters.length+')':''}</button></div>
    </div>
    {activeFilters.length>0 && <div className="active-filters" aria-label="Active filters">{activeFilters.map(filter=><button key={filter.key} onClick={()=>update({[filter.key]:undefined,...(filter.key==='workspaceIds'?{itemIds:undefined}:{})})}>{filter.label}<X size={13}/></button>)}</div>}
    <div className="period-summary"><span><CalendarDays size={14}/>{trend.length ? dateLabel(trend[0].date)+' – '+dateLabel(trend[trend.length-1].date) : 'No dates'} · vs {days} days earlier</span><span>{capacity ? capacity.SKU : 'All SKUs'} · F16 rate baseline</span></div>

    <section className="summary-grid workspace-summary" aria-label="Capacity key metrics">
      {stats.map(({name,value,change,icon:Icon})=><article className="summary-card" key={name}><div className="summary-card-heading"><span>{name}</span><span className="metric-icon"><Icon size={18}/></span></div><strong className="metric-value">{value}</strong><p className="metric-note">{change ?? '—'} <span>vs earlier</span></p></article>)}
    </section>

    <section className="workspace-charts top-charts">
      <article className="panel"><div className="panel-heading"><div><h2>Consumption trend</h2><p>Current vs earlier period · click a day to filter</p></div></div><AnalyticsChart option={lineOption} empty={!trend.some(row=>row.current!=null || row.previous!=null)} height={265} onSelect={({dataIndex})=>{if(dataIndex!=null && trend[dataIndex])selectDay(trend[dataIndex].date)}}/></article>
      <article className="panel"><div className="panel-heading"><div><h2>Consumption by workspace</h2><p>Share of total CU seconds</p></div></div><AnalyticsChart option={donutOption} empty={!pieRows.length} height={265} onSelect={({name})=>{const row=pieRows.find(row=>row.name===name);if(row)selectWorkspace(row.id)}}/></article>
    </section>

    <section className="workspace-charts equal-charts">
      <article className="panel"><div className="panel-heading"><div><h2>Consumption change</h2><p>Workspace comparison in percentage points</p></div></div><AnalyticsChart option={deltaOption} empty={!deltaRows.length} height={260} onSelect={({name})=>{const row=deltaRows.find(row=>row.name===name);if(row)selectWorkspace(row.id)}}/></article>
      <article className="panel"><div className="panel-heading"><div><h2>Operations by workload</h2><p>Earlier and current operation counts</p></div></div><AnalyticsChart option={workloadOption} empty={!workloadRows.length} height={260} onSelect={({name})=>{if(name&&workloadRows.some(row=>row.name===name))selectWorkload(name)}}/></article>
    </section>

    <section className="workspace-charts equal-charts">
      <article className="panel data-panel"><div className="panel-heading"><div><h2>Item usage</h2><p>Item activity across both periods</p></div></div>
        <AnalyticsTable rows={items} rowKey={row=>row.id} searchText={row=>row.name+' '+row.kind+' '+row.status} searchLabel="Search items" pageSize={7}
          columns={[
            {label:'Item',render:row=><button className="table-filter-link" onClick={()=>selectItem(row.id)}>{row.name}<small>{row.kind}</small></button>},
            {label:'Before',align:'center',render:row=><StatusDot value={row.previous}/>},
            {label:'Now',align:'center',render:row=><StatusDot value={row.current}/>},
            {label:'Status',render:row=><StatusTag value={row.status}/>},
            {label:'Usage',align:'right',render:row=>pct(row.consumption)},
          ]}/>
      </article>
      <article className="panel data-panel"><div className="panel-heading"><div><h2>User usage</h2><p>Activity by workspace membership</p></div></div>
        <AnalyticsTable rows={users} rowKey={row=>row.name} searchText={row=>row.name+' '+row.status} searchLabel="Search users" pageSize={7}
          columns={[
            {label:'User',render:row=><button className="table-filter-link" onClick={()=>selectUser(row.name)} title={row.name}>{row.name}</button>},
            {label:'Before',align:'center',render:row=><StatusDot value={row.previous}/>},
            {label:'Now',align:'center',render:row=><StatusDot value={row.current}/>},
            {label:'Status',render:row=><StatusTag value={row.status}/>},
            {label:'Ops',align:'right',render:row=>num(row.operations)},
          ]}/>
      </article>
    </section>

    <section className="panel data-panel operations-panel">
      <div className="panel-heading"><div><h2>Operation detail</h2><p>Combined Interactive and Background operations · sorted by CU consumption</p></div></div>
      <AnalyticsTable rows={operations} rowKey={row=>row.id} searchText={row=>[row.operation,row.item,row.user,row.date,row.status,row.type].join(' ')} searchLabel="Search operations" pageSize={10}
        columns={[
          {label:'Operation',render:row=>row.operation},
          {label:'CU (s)',align:'right',render:row=>num(row.cu)},
          {label:'Status',render:row=><StatusTag value={row.status}/>},
          {label:'Duration (s)',align:'right',render:row=>num(row.duration)},
          {label:'Item',render:row=><button className="table-filter-link" onClick={()=>selectItem(row.itemId)}>{row.item}</button>},
          {label:'User',render:row=><button className="table-filter-link" onClick={()=>selectUser(row.user)}>{row.user}</button>},
          {label:'Type',render:row=>row.type},
          {label:'Date',render:row=>dateLabel(row.date)},
        ]}/>
    </section>
    {drawer&&<WorkspaceFilters data={data} selection={selection} onChange={update} onReset={reset} onClose={closeDrawer}/>}
  </ReportShell>
}
