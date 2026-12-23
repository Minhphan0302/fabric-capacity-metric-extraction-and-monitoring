import { Link } from 'react-router-dom'
import { Activity, ArrowRight, BarChart3, CalendarDays, Layers, Users, Database } from 'lucide-react'
import { createPortfolioQuery, loadSyntheticPortfolio } from '../data/index.ts'

const data = loadSyntheticPortfolio()
const query = createPortfolioQuery(data, { xDays: [14] })
const measures = query.measures()
const dates = [...query.filters.calendar].sort((a, b) => a.Date.localeCompare(b.Date))
const number = (value: number | null) => value == null ? '—' : value.toLocaleString('en-US')
const formatDate = (value: string) => new Date(value + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })

const trend = dates.map(date => {
  const rows = query.filters.facts.filter(row => row['Date Key'] === date.Date)
  return {
    date: date.Date,
    interactive: new Set(rows.filter(row => row['Utilization Type'] === 'Interactive').map(row => row['Operation Id'])).size,
    background: new Set(rows.filter(row => row['Utilization Type'] === 'Background').map(row => row['Operation Id'])).size,
  }
})
const chartMax = Math.max(100, Math.ceil(Math.max(0, ...trend.map(row => row.interactive + row.background)) / 100) * 100)
const current = measures['Total Operations']
const previous = measures['Total Operations - Previous X Days']
const change = current !== null && previous !== null && previous > 0 ? (current - previous) / previous * 100 : null
const dateRange = dates.length ? formatDate(dates[0].Date) + ' – ' + formatDate(dates[dates.length - 1].Date) : 'No dates available'

const stats = [
  { label: 'Total operations', value: current, icon: Activity, note: change === null ? 'Last 14 days' : (change >= 0 ? '+' : '') + change.toFixed(1) + '% vs previous 14 days' },
  { label: 'Active users', value: measures['Total Active Users'], icon: Users, note: 'Distinct active users' },
  { label: 'Workspaces', value: measures['Total Workspaces'], icon: Layers, note: 'Across ' + data.capacities.length + ' capacities' },
  { label: 'Total items', value: measures['Total Items'], icon: Database, note: 'Tracked Fabric items' },
]

const reports = [
  { title: 'Workspace Adoption', path: '/workspace-adoption', description: 'Monitor consumption, peak usage and workload-level operations.', icon: BarChart3 },
  { title: 'User Adoption', path: '/user-adoption', description: 'Explore active users, engagement and activity patterns.', icon: Users },
]

export default function HomePage() {
  return (
    <main className="report-page overview-page">
      <header className="page-header">
        <div>
          <h1>Enterprise Capacity Monitoring</h1>
          <p>Monitor usage and adoption across your Fabric environment.</p>
        </div>
        <div className="period-pill"><CalendarDays size={16} aria-hidden="true" />{dateRange}<span> · 14 days</span></div>
      </header>

      <section className="summary-grid" aria-label="Key metrics">
        {stats.map(({ label, value, icon: Icon, note }, index) => (
          <article className="summary-card" key={label}>
            <div className="summary-card-heading"><span>{label}</span><span className="metric-icon"><Icon size={18} aria-hidden="true" /></span></div>
            <strong className="metric-value">{number(value)}</strong>
            <p className={index === 0 && change !== null ? (change >= 0 ? 'metric-note positive' : 'metric-note negative') : 'metric-note'}>{note}</p>
          </article>
        ))}
      </section>

      <section className="overview-grid" aria-label="Activity overview">
        <article className="panel activity-panel">
          <div className="panel-heading"><div><h2>Operation activity</h2><p>Daily operations by utilization type</p></div></div>
          <div className="chart-legend"><span><i className="legend-dot interactive" />Interactive</span><span><i className="legend-dot background" />Background</span></div>
          <div className="bar-chart" role="img" aria-label={'Daily operations for ' + dateRange}>
            <div className="chart-y-axis"><span>{chartMax}</span><span>{chartMax / 2}</span><span>0</span></div>
            <div className="chart-plot">
              <div className="chart-gridlines" aria-hidden="true"><i /><i /><i /></div>
              <div className="bar-columns">
                {trend.map((row, index) => (
                  <div className="bar-column" key={row.date} title={formatDate(row.date) + ': ' + row.interactive + ' interactive, ' + row.background + ' background'}>
                    <div className="bar-stack" style={{ height: ((row.interactive + row.background) / chartMax * 100) + '%' }}>
                      <span className="bar-background" style={{ flexGrow: row.background }} />
                      <span className="bar-interactive" style={{ flexGrow: row.interactive }} />
                    </div>
                    <span className="bar-date">{index % 2 === 0 || index === trend.length - 1 ? formatDate(row.date) : ''}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </article>

        <article className="panel capacity-panel">
          <div className="panel-heading"><div><h2>Capacity distribution</h2><p>Workspace allocation</p></div><span className="metric-icon"><Layers size={18} aria-hidden="true" /></span></div>
          <div className="capacity-list">
            {data.capacities.map((capacity) => {
              const count = data.workspaces.filter(workspace => workspace['Capacity Id'] === capacity['Capacity Id']).length
              return <div className="capacity-row" key={capacity['Capacity Id']}>
                <div className="capacity-name"><strong>{capacity['Capacity name']}</strong><span className="sku-tag">{capacity.SKU}</span></div>
                <div className="capacity-track"><span style={{ width: (data.workspaces.length ? count / data.workspaces.length * 100 : 0) + '%' }} /></div>
                <span className="capacity-count">{count} workspaces</span>
              </div>
            })}
          </div>
        </article>
      </section>

      <section className="report-section" aria-label="Detailed reports">
        <h2>Explore reports</h2>
        <div className="report-card-grid">
          {reports.map(({ title, path, description, icon: Icon }) => (
            <Link className="report-link-card" to={path} key={path}>
              <span className="report-link-icon"><Icon size={23} aria-hidden="true" /></span>
              <div><h3>{title}</h3><p>{description}</p></div>
              <span className="report-link-arrow"><ArrowRight size={20} aria-hidden="true" /></span>
            </Link>
          ))}
        </div>
      </section>
    </main>
  )
}
