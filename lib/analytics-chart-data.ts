/**
 * Helpers to build chart labels for analytics (x-axis).
 * Used by overall and class-specific dashboards.
 */

export interface WithTimestamp {
  timestamp: Date
}

/**
 * Labels for weekly trend (Accuracy 4w, Improvement rate).
 * e.g. "Week 1", "Week 2", … or "12/2", "12/9", …
 */
export function labelsForTrend(snapshots: WithTimestamp[]): string[] {
  return snapshots.map((s, i) => {
    const d = new Date(s.timestamp)
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  })
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

/**
 * Labels for last 7 days (Daily Mastery, Practice frequency).
 * e.g. "Mon", "Tue", … or "12/24", "12/25", …
 */
export function labelsForLast7Days(): string[] {
  const now = new Date()
  const labels: string[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    labels.push(DAY_NAMES[d.getDay()])
  }
  return labels
}
