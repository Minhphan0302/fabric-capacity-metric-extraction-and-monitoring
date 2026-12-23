import { useMemo, useState } from 'react'
import { Activity, Database, Layers, Users, X } from 'lucide-react'
import type { EChartsOption } from 'echarts'
import ReportShell from '../components/ReportShell.tsx'
import AnalyticsChart from '../components/AnalyticsChart.tsx'
import AnalyticsTable from '../components/AnalyticsTable.tsx'
import { FilterSelect } from '../components/WorkspaceFilters.tsx'
import { loadSyntheticPortfolio, type FilterSelection, type UtilizationType } from '../data/index.ts'
import { buildUserDashboard } from '../analytics/userDashboard.ts'
import './WorkspaceAdoptionPage.css'
import './UserAdoptionPage.css'

const data = loadSyntheticPortfolio()
const dates = data.calendar.map(row=>row.Date).sort()
const options = (values:string[])=>[...new Set(values)].sort().map(value=>({value,label:value}))
const one = (v:string)=>v?[v]:undefined
const number = (v:number|null)=>v==null?'—':v.toLocaleString('en-US')
const labelDate = (v:string)=>new Date(v+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})
const base:EChartsOption = {color:['#23887c'],textStyle:{fontSize:11,color:'#64767c'},animationDuration:250}
const axis = {axisTick:{show:false},axisLine:{lineStyle:{color:'#dce6e7'}},splitLine:{lineStyle:{color:'#eaf0f1'}}}
const grid = {left:8,right:20,top:15,bottom:12,containLabel:true}
type Rank = {id:string;name:string;users:number}
function rankOption(rows:Rank[]):EChartsOption {
  return {...base,grid:{...grid,right:34},tooltip:{trigger:'axis'},xAxis:{...axis,type:'value',minInterval:1},
    yAxis:{...axis,type:'category',data:rows.map(row=>row.name),axisLabel:{width:140,overflow:'truncate'}},
    series:[{type:'bar',data:rows.map(row=>row.users),barMaxWidth:18,itemStyle:{borderRadius:4},label:{show:true,position:'right'}}]}
}
export default function UserAdoptionPage() {
  const [selection,setSelection] = useState<FilterSelection>({})
  const [period,setPeriod] = useState('all')
  const update=(patch:Partial<FilterSelection>)=>setSelection(old=>({...old,...patch}))
  const periodDates=period==='all'?dates:dates.slice(-Number(period))
  const dashboard=useMemo(()=>buildUserDashboard(data,{...selection,dates:selection.dates??(period==='all'?undefined:dates.slice(-Number(period)))}),[selection,period])
  const {summary,workspaceRanks,itemRanks,trend,heat,weekdays,hourGroups,detail}=dashboard
  const workspaces=data.workspaces.filter(row=>!selection.capacityIds||selection.capacityIds.includes(row['Capacity Id']))
  const items=data.items.filter(row=>workspaces.some(w=>w['Workspace Id']===row['Workspace Id'])&&(!selection.workspaceIds||selection.workspaceIds.includes(row['Workspace Id'])))
  const reset=()=>{setSelection({});setPeriod('all')}
  const chooseWorkspace=(id:string)=>update({workspaceIds:selection.workspaceIds?.[0]===id?undefined:[id],itemIds:undefined})
  const chooseItem=(id:string)=>update({itemIds:selection.itemIds?.[0]===id?undefined:[id]})
  const chooseUser=(key:number)=>update({userKeys:selection.userKeys?.[0]===key?undefined:[key]})
  const workspaceTop=workspaceRanks.slice(0,10).reverse()
  const itemTop=itemRanks.slice(0,10).reverse()
  const stats=[
    {name:'Workspaces',value:summary['Total Workspaces'],note:'In current scope',icon:Layers},
    {name:'Total items',value:summary['Total Items'],note:'In current scope',icon:Database},
    {name:'Active users',value:summary['Total Active Users'],note:'Distinct users with activity',icon:Users},
    {name:'Activities',value:summary['Total Operations'],note:'Distinct operation IDs',icon:Activity},
  ]
  const trendOption:EChartsOption={...base,grid,tooltip:{trigger:'axis'},xAxis:{...axis,type:'category',data:trend.map(row=>labelDate(row.date)),boundaryGap:false,axisLabel:{hideOverlap:true}},yAxis:{...axis,type:'value',minInterval:1},series:[{type:'line',name:'Active users',data:trend.map(row=>row.users),symbolSize:5,smooth:true,lineStyle:{width:2.4},areaStyle:{color:'rgba(35,136,124,.13)'}}]}
  const scatterOption:EChartsOption={...base,grid:{...grid,bottom:22,top:18},tooltip:{trigger:'item',formatter:'{b}: {c}'},
    xAxis:{...axis,type:'value',name:'Operations',nameLocation:'middle',nameGap:25},yAxis:{...axis,type:'value',name:'Active users',minInterval:1},
    series:[{type:'scatter',symbolSize:12,data:workspaceRanks.map(row=>({name:row.name,value:[row.operations,row.users]})),itemStyle:{opacity:.85}}]}
  const heatOption:EChartsOption={...base,grid:{left:8,right:12,top:8,bottom:38,containLabel:true},
    tooltip:{position:'top',formatter:params=>{
      const v=(params as {value:number[]}).value
      return `${weekdays[v[1]]}, ${hourGroups[v[0]]}: ${number(v[2])} operations`
    }},
    xAxis:{type:'category',data:hourGroups.map(s=>s.slice(0,5)),splitArea:{show:true},axisLabel:{fontSize:10}},
    yAxis:{type:'category',data:weekdays,inverse:true,splitArea:{show:true}},
    visualMap:{min:0,max:Math.max(1,...heat.map(row=>row[2])),calculable:false,orient:'horizontal',left:'center',bottom:0,inRange:{color:['#eef4f3','#8bc3b6','#176c62']},text:['High','Low']},
    series:[{type:'heatmap',data:heat,label:{show:true,fontSize:10,color:'#14292e'},itemStyle:{borderWidth:2,borderColor:'#fff'}}]}
  return <ReportShell title="User Adoption" description="Explore active users, engagement and workspace adoption patterns.">
    <div className="analytics-toolbar adoption-filters">
      <FilterSelect label="Capacity" value={selection.capacityIds?.[0]} options={data.capacities.map(row=>({value:row['Capacity Id'],label:row['Capacity name']+' · '+row.SKU}))} onChange={v=>update({capacityIds:one(v),workspaceIds:undefined,itemIds:undefined})}/>
      <label className="analytics-field"><span>Date range</span><select value={period} onChange={e=>{setPeriod(e.target.value);update({dates:undefined})}}><option value="all">All available dates</option><option value="14">Last 14 days</option><option value="7">Last 7 days</option></select></label>
      <FilterSelect label="Workspace" value={selection.workspaceIds?.[0]} options={workspaces.map(row=>({value:row['Workspace Id'],label:row['Workspace name']}))} onChange={v=>update({workspaceIds:one(v),itemIds:undefined})}/>
      <FilterSelect label="Item" value={selection.itemIds?.[0]} options={items.map(row=>({value:row['Item Id'],label:row['Item name']}))} onChange={v=>update({itemIds:one(v)})}/>
      <FilterSelect label="User group" value={selection.itUserGroups?.[0]} options={options(data.users.map(row=>row['IT User Group']))} onChange={v=>update({itUserGroups:one(v)})}/>
      <FilterSelect label="User type" value={selection.externalUserDisplays?.[0]} options={options(data.users.map(row=>row['Is External User Display']))} onChange={v=>update({externalUserDisplays:one(v)})}/>
      <FilterSelect label="Utilization" value={selection.utilizationTypes?.[0]} options={options(['Interactive','Background'])} onChange={v=>update({utilizationTypes:v?[v as UtilizationType]:undefined})}/>
      <button className="analytics-button" onClick={reset}>Reset filters</button>
    </div>
    <div className="period-summary"><span>{periodDates.length?labelDate(periodDates[0])+' – '+labelDate(periodDates[periodDates.length-1]):'No dates'}</span><span>Synthetic data · distinct-user metrics</span></div>
    {(selection.dates?.length||selection.userKeys?.length)?<div className="active-filters">
      {selection.dates?.length?<button onClick={()=>update({dates:undefined})}>{labelDate(selection.dates[0])}<X size={13}/></button>:null}
      {selection.userKeys?.length?<button onClick={()=>update({userKeys:undefined})}>{data.users.find(row=>row.TimepointUserKey===selection.userKeys?.[0])?.User}<X size={13}/></button>:null}
    </div>:null}
    <section className="summary-grid workspace-summary">{stats.map(({name,value,note,icon:Icon})=><article className="summary-card" key={name}><div className="summary-card-heading"><span>{name}</span><span className="metric-icon"><Icon size={18}/></span></div><strong className="metric-value">{number(value)}</strong><p className="metric-note">{note}</p></article>)}</section>
    <section className="workspace-charts equal-charts">
      <article className="panel"><div className="panel-heading"><div><h2>Active users over time</h2><p>Daily distinct users · select a date to filter</p></div></div><AnalyticsChart option={trendOption} height={250} empty={!trend.some(row=>row.users>0)} onSelect={({dataIndex})=>{if(dataIndex!=null&&trend[dataIndex])update({dates:[trend[dataIndex].date]})}}/></article>
      <article className="panel"><div className="panel-heading"><div><h2>Workspace adoption</h2><p>Activities vs active users · select a workspace</p></div></div><AnalyticsChart option={scatterOption} height={250} empty={!workspaceRanks.length} onSelect={({dataIndex})=>{if(dataIndex!=null&&workspaceRanks[dataIndex])chooseWorkspace(workspaceRanks[dataIndex].id)}}/></article>
    </section>
    <section className="workspace-charts equal-charts">
      <article className="panel"><div className="panel-heading"><h2>Top workspaces by active users</h2></div><AnalyticsChart option={rankOption(workspaceTop)} height={270} empty={!workspaceTop.length} onSelect={({dataIndex})=>{if(dataIndex!=null&&workspaceTop[dataIndex])chooseWorkspace(workspaceTop[dataIndex].id)}}/></article>
      <article className="panel"><div className="panel-heading"><h2>Top items by active users</h2></div><AnalyticsChart option={rankOption(itemTop)} height={270} empty={!itemTop.length} onSelect={({dataIndex})=>{if(dataIndex!=null&&itemTop[dataIndex])chooseItem(itemTop[dataIndex].id)}}/></article>
    </section>
    <section className="workspace-charts equal-charts">
      <article className="panel data-panel"><div className="panel-heading"><div><h2>Quarterly operation detail</h2><p>Month and user-level activity</p></div></div>
        <AnalyticsTable rows={detail} rowKey={row=>row.id} searchText={row=>[row.quarter,row.month,row.user].join(' ')} searchLabel="Search users" pageSize={8} columns={[
          {label:'Quarter',render:row=>row.quarter},{label:'Month',render:row=>row.month},
          {label:'User',render:row=><button className="table-filter-link" title={row.user} onClick={()=>chooseUser(row.userKey)}>{row.user}</button>},
          {label:'Activities',align:'right',render:row=>number(row.operations)},{label:'Active days',align:'right',render:row=>number(row.days)},
        ]}/>
      </article>
      <article className="panel"><div className="panel-heading"><div><h2>Daily activity frequency</h2><p>Distinct operations by weekday and three-hour interval</p></div></div><AnalyticsChart option={heatOption} height={335} empty={!detail.length}/></article>
    </section>
  </ReportShell>
}
