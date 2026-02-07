'use client'

export function DashboardPageWrapper({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col flex-1 min-h-0">
      {children}
    </div>
  )
}
