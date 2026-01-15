import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function generateJoinCode(): string {
  return Math.random().toString(36).substring(2, 10).toUpperCase()
}

export function getJoinCodeExpiration(): Date {
  const date = new Date()
  date.setDate(date.getDate() + 30) // 30 days from now
  return date
}

