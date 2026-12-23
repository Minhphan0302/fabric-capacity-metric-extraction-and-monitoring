import type { ReactNode } from 'react'

interface ReportShellProps {
  title: string
  description?: string
  actions?: ReactNode
  children: ReactNode
}

export default function ReportShell({ title, description, actions, children }: ReportShellProps) {
  return (
    <main className="report-page">
      <header className="page-header">
        <div>
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {actions && <div className="page-actions">{actions}</div>}
      </header>
      <section className="report-content" aria-label={title}>{children}</section>
    </main>
  )
}
