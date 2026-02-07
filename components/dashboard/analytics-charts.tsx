'use client'

import { useId } from 'react'
import { useTheme } from 'next-themes'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export type ValueFormat = 'percent' | 'count'

export interface AnalyticsChartProps {
  values: number[]
  labels?: string[]
  valueFormat: ValueFormat
}

function clamp01(n: number) {
  if (Number.isNaN(n)) return 0
  return Math.max(0, Math.min(1, n))
}

function formatTooltipValue(v: number, fmt: ValueFormat) {
  if (fmt === 'percent') return `${Math.round(clamp01(v) * 100)}%`
  return `${Math.round(v)}`
}

function buildData(values: number[], labels?: string[]) {
  return values.map((value, i) => ({
    name: labels?.[i] ?? `#${i + 1}`,
    value,
  }))
}

export function AnalyticsLineChart({
  values,
  labels,
  valueFormat,
}: AnalyticsChartProps) {
  const id = useId().replace(/:/g, '')
  const { resolvedTheme } = useTheme()
  const isDark = (resolvedTheme ?? 'light') === 'dark'
  const stroke = isDark ? 'hsl(215, 20%, 65%)' : 'hsl(222, 47%, 11%)'
  const gridStroke = isDark ? 'hsl(215, 15%, 35%)' : 'hsl(215, 20%, 88%)'
  const data = buildData(values, labels)
  const gradientId = `analytics-line-fill-${id}`

  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart
        data={data}
        margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity={0.25} />
            <stop offset="100%" stopColor={stroke} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 11 }}
          stroke={isDark ? 'hsl(215, 20%, 55%)' : 'hsl(215, 16%, 47%)'}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          domain={valueFormat === 'percent' ? [0, 1] : [0, 'auto']}
          tickFormatter={
            valueFormat === 'percent'
              ? (v: number) => `${Math.round(v * 100)}%`
              : undefined
          }
          tick={{ fontSize: 11 }}
          stroke={isDark ? 'hsl(215, 20%, 55%)' : 'hsl(215, 16%, 47%)'}
          axisLine={false}
          tickLine={false}
          width={36}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: isDark ? 'hsl(222, 20%, 18%)' : 'hsl(0, 0%, 100%)',
            border: `1px solid ${gridStroke}`,
            borderRadius: '8px',
            fontSize: '13px',
          }}
          labelStyle={{ color: isDark ? 'hsl(215, 20%, 75%)' : 'hsl(222, 47%, 11%)' }}
          formatter={(v) => [formatTooltipValue(Number(v ?? 0), valueFormat), '']}
          labelFormatter={(label) => (label ? String(label) : '')}
        />
        <Area
          type="monotone"
          dataKey="value"
          stroke={stroke}
          strokeWidth={2.5}
          fill={`url(#${gradientId})`}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function AnalyticsBarChart({
  values,
  labels,
  valueFormat,
}: AnalyticsChartProps) {
  const { resolvedTheme } = useTheme()
  const isDark = (resolvedTheme ?? 'light') === 'dark'
  const fill = isDark ? 'hsl(215, 25%, 55%)' : 'hsl(222, 47%, 18%)'
  const gridStroke = isDark ? 'hsl(215, 15%, 35%)' : 'hsl(215, 20%, 88%)'
  const data = buildData(values, labels)

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart
        data={data}
        margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 11 }}
          stroke={isDark ? 'hsl(215, 20%, 55%)' : 'hsl(215, 16%, 47%)'}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          domain={[0, 'auto']}
          tickFormatter={
            valueFormat === 'percent'
              ? (v: number) => `${Math.round(v * 100)}%`
              : (v: number) => `${Math.round(v)}`
          }
          tick={{ fontSize: 11 }}
          stroke={isDark ? 'hsl(215, 20%, 55%)' : 'hsl(215, 16%, 47%)'}
          axisLine={false}
          tickLine={false}
          width={36}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: isDark ? 'hsl(222, 20%, 18%)' : 'hsl(0, 0%, 100%)',
            border: `1px solid ${gridStroke}`,
            borderRadius: '8px',
            fontSize: '13px',
          }}
          labelStyle={{ color: isDark ? 'hsl(215, 20%, 75%)' : 'hsl(222, 47%, 11%)' }}
          formatter={(v) => [formatTooltipValue(Number(v ?? 0), valueFormat), '']}
          labelFormatter={(label) => (label ? String(label) : '')}
        />
        <Bar dataKey="value" fill={fill} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
