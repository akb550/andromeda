import { type ClassValue, clsx } from "clsx"

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs)
}

export function generateJoinCode(): string {
  return Math.random().toString(36).substring(2, 10).toUpperCase()
}

export function getJoinCodeExpiration(): Date {
  const date = new Date()
  date.setDate(date.getDate() + 30) // 30 days from now
  return date
}

/** Format assignment status for display (e.g. PUBLISHED → Published) */
export function formatAssignmentStatus(status: string): string {
  if (!status) return status
  return status.charAt(0).toUpperCase() + status.slice(1).toLowerCase()
}

