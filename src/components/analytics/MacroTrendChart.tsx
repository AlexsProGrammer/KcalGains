import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { useT } from '@/i18n'
import { useNutritionTrend } from '@/hooks/useNutritionTrend'
import { AXIS_COLOR, GRID_COLOR, MACRO_COLORS, TOOLTIP_STYLE } from '@/theme/chartColors'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

type MacroTrendChartProps = {
  days?: number | 'all'
}

export function MacroTrendChart({ days = 30 }: MacroTrendChartProps) {
  const { t, format } = useT()
  const shortDate = (date: string) => format.date(date, { day: 'numeric', month: 'numeric' })
  const effectiveDays = days === 'all' ? 365 : days
  const { trend } = useNutritionTrend(effectiveDays)
  const title = days === 'all' ? t.progress.macroTrendAll : t.progress.macroTrend.replace('{days}', String(days))

  if (trend.length === 0) {
    return (
      <Card>
        <CardHeader title={title} />
        <CardContent>
          <div className="py-16 text-center text-sm text-slate-500">{t.progress.macroEmpty}</div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader title={title} />
      <CardContent>
        <div className="space-y-4">
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={trend} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={GRID_COLOR} />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke={AXIS_COLOR} tickFormatter={shortDate} />
                <YAxis tick={{ fontSize: 10 }} stroke={AXIS_COLOR} tickFormatter={format.energy} />
                <Tooltip contentStyle={TOOLTIP_STYLE} labelFormatter={shortDate} formatter={(value: number) => format.macro(value)} />
                <Legend />
                <Line type="monotone" dataKey="caloriesConsumed" stroke="rgb(var(--accent-400))" strokeWidth={2} name={t.progress.calories} dot={false} />
                <Line type="monotone" dataKey="targetCalories" stroke="rgb(var(--accent-400))" strokeWidth={1} strokeDasharray="5 5" name={t.progress.targetKcal} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={GRID_COLOR} />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke={AXIS_COLOR} tickFormatter={shortDate} />
                <YAxis tick={{ fontSize: 10 }} stroke={AXIS_COLOR} tickFormatter={format.energy} />
                <Tooltip contentStyle={TOOLTIP_STYLE} labelFormatter={shortDate} formatter={(value: number) => format.macro(value)} />
                <Legend />
                <Bar dataKey="proteinConsumed" stackId="a" fill={MACRO_COLORS.protein} name={t.progress.proteinGrams} />
                <Bar dataKey="carbsConsumed" stackId="a" fill={MACRO_COLORS.carbs} name={t.progress.carbsGrams} />
                <Bar dataKey="fatConsumed" stackId="a" fill={MACRO_COLORS.fat} name={t.progress.fatGrams} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
