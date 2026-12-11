import { Bar, BarChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from "recharts"

import { Amount } from "@/components/amount"
import { TimelineCard } from "@/components/summary"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { type ChartConfig, ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table"
import { inr, inrShort } from "@/lib/format"
import { type FyResult, type Model } from "@/lib/payroll"
import type { Inputs } from "@/lib/types"

const chartConfig = {
  net: { label: "In-hand", color: "var(--positive)" },
  tds: { label: "TDS", color: "var(--tax)" },
  other: { label: "EPF + prof. tax + shares", color: "var(--deduction)" },
} satisfies ChartConfig

function MonthlyChart({ model }: { model: Model }) {
  const data = model.fy.flatMap((fy) =>
    fy.months.map((m) => ({
      month: m.label.replace(/ (\d{2})(\d{2})$/, " '$2"),
      net: Math.round(m.net),
      tds: Math.round(m.salaryTds + m.bonusTds),
      other: Math.round(m.employeePf + m.professionalTax + m.shareContribution),
      bonus: m.isBonusMonth,
    }))
  )
  const fy2Start = data[12]?.month

  return (
    <Card>
      <CardHeader>
        <CardTitle>Where each month's pay goes</CardTitle>
        <CardDescription>
          {model.fy[0].months[0].label} – {model.fy[1].months[11].label}. Bars show gross pay split into what reaches your bank, TDS, and EPF + professional tax + share contributions. Hover for exact amounts.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="aspect-auto h-72 w-full">
          <BarChart data={data} margin={{ left: 4, right: 4, top: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis dataKey="month" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={8} tickMargin={8} />
            <YAxis tickLine={false} axisLine={false} width={56} tickFormatter={(v: number) => inrShort(v)} />
            {fy2Start && <ReferenceLine x={fy2Start} stroke="var(--border)" strokeDasharray="4 4" />}
            <ChartTooltip
              cursor={{ fill: "var(--muted)", opacity: 0.5 }}
              content={
                <ChartTooltipContent
                  className="min-w-44"
                  formatter={(value, name, item) => (
                    <div className="flex w-full items-center gap-2">
                      <span className="size-2.5 shrink-0 rounded-[2px]" style={{ background: item.color }} />
                      <span className="text-muted-foreground">{chartConfig[name as keyof typeof chartConfig]?.label ?? name}</span>
                      <span className="ml-auto font-mono font-medium tabular-nums">{inr(Number(value))}</span>
                    </div>
                  )}
                />
              }
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="net" stackId="a" fill="var(--color-net)" />
            <Bar dataKey="tds" stackId="a" fill="var(--color-tds)" />
            <Bar dataKey="other" stackId="a" fill="var(--color-other)" radius={[3, 3, 0, 0]} />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

function Payslip({ fy }: { fy: FyResult }) {
  const m = fy.months.find((r) => r.isBonusMonth)!
  const rows: [string, number, "add" | "sub" | "total", string?][] = [
    ["Base pay", m.base, "add"],
    ["HRA", m.hra, "add"],
    ["Performance bonus", m.bonus, "add"],
    ["Gross pay", m.gross, "total"],
    ["Employee EPF", m.employeePf, "sub"],
    ["Professional tax", m.professionalTax, "sub"],
    ["Share contribution", m.shareContribution, "sub"],
    ["TDS on salary", m.salaryTds, "sub"],
    ["TDS on bonus", m.bonusTds, "sub"],
  ]
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          Payslip · {m.label}
          <Badge variant="secondary" className="text-bonus">Bonus month</Badge>
          {m.afterHike && <Badge variant="outline">New base</Badge>}
        </CardTitle>
        <CardDescription>
          Bonus {inr(fy.bonus)} → {inr(fy.bonus - fy.bonusTax)} after tax ({inr(fy.bonusTax)} at your marginal rate)
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableBody>
            {rows.map(([label, value, kind]) => (
              <TableRow key={label} className={kind === "total" ? "border-t-2 font-medium" : undefined}>
                <TableCell className={kind === "sub" ? "pl-4 text-muted-foreground" : undefined}>{label}</TableCell>
                <TableCell className="text-right">
                  <Amount value={value} negate={kind === "sub"} tone={kind === "sub" ? (label.startsWith("TDS") ? "tax" : "deduction") : label.includes("bonus") ? "bonus" : "default"} />
                </TableCell>
              </TableRow>
            ))}
            <TableRow className="border-t-2 hover:bg-transparent">
              <TableCell className="font-semibold">Net in-hand</TableCell>
              <TableCell className="text-right text-lg font-semibold">
                <Amount value={m.net} tone="positive" />
              </TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

export function OverviewTab({ inputs, model }: { inputs: Inputs; model: Model }) {
  return (
    <div className="flex flex-col gap-4">
      <MonthlyChart model={model} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Payslip fy={model.fy[0]} />
        <Payslip fy={model.fy[1]} />
      </div>
      <TimelineCard inputs={inputs} model={model} />
    </div>
  )
}
