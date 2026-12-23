import { useState, type ReactNode } from 'react'

export interface Column<Row> { label: string; render: (row: Row) => ReactNode; align?: 'left' | 'right' | 'center' }
interface Props<Row> {
  rows: readonly Row[]
  columns: Column<Row>[]
  rowKey: (row: Row) => string
  searchText: (row: Row) => string
  pageSize?: number
  searchLabel: string
}
export default function AnalyticsTable<Row>({ rows, columns, rowKey, searchText, pageSize = 8, searchLabel }: Props<Row>) {
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const query = search.trim().toLowerCase()
  const results = query ? rows.filter(row => searchText(row).toLowerCase().includes(query)) : rows
  const lastPage = Math.max(0, Math.ceil(results.length / pageSize) - 1)
  const activePage = Math.min(page, lastPage)
  const start = activePage * pageSize
  const visible = results.slice(start, start + pageSize)
  return <>
    <div className="table-tools"><input type="search" aria-label={searchLabel} placeholder={searchLabel} value={search} onChange={e => { setSearch(e.target.value); setPage(0) }}/><span>{results.length.toLocaleString('en-US')} rows</span></div>
    <div className="analytics-table-scroll"><table className="analytics-table"><thead><tr>
      {columns.map(col => <th key={col.label} style={{ textAlign: col.align ?? 'left' }} scope="col">{col.label}</th>)}
    </tr></thead><tbody>
      {visible.map(row => <tr key={rowKey(row)}>{columns.map(col => <td key={col.label} style={{textAlign: col.align ?? 'left'}}>{col.render(row)}</td>)}</tr>)}
      {visible.length === 0 && <tr><td colSpan={columns.length} className="empty-row">No matching data</td></tr>}
    </tbody></table></div>
    <div className="table-pagination">
      <span>{results.length ? start + 1 : 0}–{Math.min(start + pageSize, results.length)} of {results.length.toLocaleString('en-US')}</span>
      <div><button className="analytics-button small" onClick={() => setPage(activePage - 1)} disabled={activePage === 0}>Prev</button><button className="analytics-button small" onClick={() => setPage(activePage + 1)} disabled={activePage >= lastPage}>Next</button></div>
    </div>
  </>
}
