import * as React from "react"
import { cn } from "cn"
import { InfoIcon } from "lucide-react"
import { Bar, BarChart, CartesianGrid, Line, ComposedChart, XAxis, YAxis } from "recharts"

import { Amount } from "@/components/amount"
import { NumberInput } from "@/components/fields"
import { YearSwitcher } from "@/components/tabs/monthly-tab"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { type ChartConfig, ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { InputsApi } from "@/hooks/use-inputs"
import { inr, inrShort } from "@/lib/format"
import { currentMonthIndex, fyIndex, MONTH_LONG } from "@/lib/payroll"
import { buildRetirement, EPF_TAX_FREE_CONTRIBUTION, type RetirementMonth } from "@/lib/retirement"

const monthlyChartConfig = {
  epf: { label: "EPF", color: "var(--positive)" },
  nps: { label: "NPS", color: "var(--bonus)" },
} satisfies ChartConfig

const projectionChartConfig = {
  epf: { label: "EPF balance", color: "var(--positive)" },
  nps: { label: "NPS balance", color: "var(--bonus)" },
  contributed: { label: "Total put in", color: "var(--muted-foreground)" },
} satisfies ChartConfig

function Stat({ label, value, sub, tone }: { label: string; value: number; sub: React.ReactNode; tone?: "positive" | "bonus" }) {
  return (
    <Card size="sm" className="gap-1.5">
      <CardHeader className="gap-0.5">
        <CardDescription className="text-xs">{label}</CardDescription>
        <CardTitle className={cn("text-xl font-semibold tabular-nums group-data-[size=sm]/card:text-xl", tone === "positive" && "text-positive", tone === "bonus" && "text-bonus")}>
          {inr(value)}
        </CardTitle>
      </CardHeader>
      <CardContent className="text-xs text-muted-foreground">{sub}</CardContent>
    </Card>
  )
}

const tooltipFormatter = (config: ChartConfig) =>
  function Formatter(value: unknown, name: unknown, item: { color?: string }) {
    return (
      <div className="flex w-full items-center gap-2">
        <span className="size-2.5 shrink-0 rounded-[2px]" style={{ background: item.color }} />
        <span className="text-muted-foreground">{config[String(name)]?.label ?? String(name)}</span>
        <span className="ml-auto font-mono font-medium tabular-nums">{inr(Number(value))}</span>
      </div>
    )
  }

export function RetirementTab({ api }: { api: InputsApi }) {
  const { inputs, setRetirement } = api
  const ret = inputs.retirement
  const r = React.useMemo(() => buildRetirement(inputs), [inputs])
  const [fyIdx, setFyIdx] = React.useState(0)

  const nowIdx = currentMonthIndex(inputs)
  const now = r.months[nowIdx ?? Math.max(0, fyIndex(inputs.hikeMonth) - 1)]
  const afterHike = r.months[12]
  const fy2End = r.years[1]
  const last = r.years.at(-1)!
  const fyMonths = r.months.filter((m) => m.fyIndex === fyIdx)
  const fy = r.years[fyIdx]
  const into = (m: RetirementMonth) => m.employeeEpf + m.employerEpf
  const sum = (f: (m: RetirementMonth) => number) => fyMonths.reduce((a, m) => a + f(m), 0)
  const taxableInterestYears = r.years.filter((y) => y.employeeEpf > EPF_TAX_FREE_CONTRIBUTION)

  const monthlyData = r.months.slice(0, 24).map((m) => ({
    month: m.label.replace(/ (\d{2})(\d{2})$/, " '$2"),
    epf: Math.round(m.epfBalance),
    nps: Math.round(m.npsBalance),
  }))
  const projectionData = r.years.map((y) => ({
    fy: y.shortLabel.replace("FY ", ""),
    epf: Math.round(y.epfClosing),
    nps: Math.round(y.npsClosing),
    contributed: Math.round(r.epfOpening + r.npsOpening + y.contributedToDate),
  }))

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-3">
        <Stat
          label={`Into EPF · ${now.label}`}
          value={into(now)}
          tone="positive"
          sub={<>you {inr(now.employeeEpf)} + employer {inr(now.employerEpf)}{into(afterHike) !== into(now) && <> · {inr(into(afterHike))} after the hike</>}</>}
        />
        <Stat
          label={`Into NPS · ${now.label}`}
          value={now.employerNps}
          tone="bonus"
          sub={<>employer only · {inr(afterHike.employerNps)} after the hike</>}
        />
        <Stat label={`EPF balance · end of ${fy2End.label}`} value={fy2End.epfClosing} tone="positive" sub={`from ${inr(r.epfOpening)} today, interest included`} />
        <Stat label={`NPS balance · end of ${fy2End.label}`} value={fy2End.npsClosing} tone="bonus" sub={`from ${inr(r.npsOpening)} today, at ${ret.npsReturnPct}% a year`} />
        <Stat label={`EPF + NPS · end of ${last.label}`} value={last.total} sub={`${inrShort(last.growthToDate)} of it is interest & returns`} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Balances month by month</CardTitle>
          <CardDescription>
            EPF interest ({ret.epfRatePct}%) is worked out monthly but credited to your passbook each March. Balances here include interest earned so far.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={monthlyChartConfig} className="aspect-auto h-60 w-full">
            <BarChart data={monthlyData} margin={{ left: 4, right: 4, top: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="month" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={8} tickMargin={8} />
              <YAxis tickLine={false} axisLine={false} width={56} tickFormatter={(v: number) => inrShort(v)} />
              <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={<ChartTooltipContent className="min-w-44" formatter={tooltipFormatter(monthlyChartConfig)} />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="epf" stackId="a" fill="var(--color-epf)" />
              <Bar dataKey="nps" stackId="a" fill="var(--color-nps)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Contributions & growth</CardTitle>
          <CardDescription>What goes in each month and how each balance builds up.</CardDescription>
          <CardAction>
            <YearSwitcher labels={r.years.slice(0, 2).map((y) => y.label)} value={fyIdx} onChange={setFyIdx} />
          </CardAction>
        </CardHeader>
        <CardContent>
          <Table className="min-w-[820px] text-[13px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead colSpan={2} />
                <TableHead colSpan={ret.epsEnabled ? 5 : 4} className="border-l text-center text-xs text-positive">EPF</TableHead>
                <TableHead colSpan={3} className="border-l text-center text-xs text-bonus">NPS</TableHead>
              </TableRow>
              <TableRow>
                <TableHead>Month</TableHead>
                <TableHead className="text-right">Basic</TableHead>
                <TableHead className="border-l text-right">You</TableHead>
                <TableHead className="text-right">Employer</TableHead>
                {ret.epsEnabled && <TableHead className="text-right">EPS</TableHead>}
                <TableHead className="text-right">Interest</TableHead>
                <TableHead className="text-right">Balance</TableHead>
                <TableHead className="border-l text-right">Employer</TableHead>
                <TableHead className="text-right">Growth</TableHead>
                <TableHead className="text-right">Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {fyMonths.map((m) => (
                <TableRow key={m.label} className={cn(m.interestCredited && "bg-positive/5")}>
                  <TableCell>
                    <span className="flex items-center gap-1.5">
                      {m.label}
                      {m.interestCredited && <Badge variant="outline" className="h-4 px-1.5 text-[10px] text-positive">Interest credited</Badge>}
                    </span>
                  </TableCell>
                  <TableCell className="text-right"><Amount value={m.basic} tone="muted" /></TableCell>
                  <TableCell className="border-l text-right"><Amount value={m.employeeEpf} /></TableCell>
                  <TableCell className="text-right"><Amount value={m.employerEpf} /></TableCell>
                  {ret.epsEnabled && <TableCell className="text-right"><Amount value={m.eps} tone="muted" /></TableCell>}
                  <TableCell className="text-right"><Amount value={m.epfInterest} tone="positive" /></TableCell>
                  <TableCell className="text-right font-medium"><Amount value={m.epfBalance} /></TableCell>
                  <TableCell className="border-l text-right"><Amount value={m.employerNps} /></TableCell>
                  <TableCell className="text-right"><Amount value={m.npsGrowth} tone="bonus" /></TableCell>
                  <TableCell className="text-right font-medium"><Amount value={m.npsBalance} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell className="font-semibold">Total {fy.shortLabel}</TableCell>
                <TableCell className="text-right"><Amount value={sum((m) => m.basic)} tone="muted" /></TableCell>
                <TableCell className="border-l text-right"><Amount value={fy.employeeEpf} /></TableCell>
                <TableCell className="text-right"><Amount value={fy.employerEpf} /></TableCell>
                {ret.epsEnabled && <TableCell className="text-right"><Amount value={fy.eps} tone="muted" /></TableCell>}
                <TableCell className="text-right"><Amount value={fy.epfInterest} tone="positive" /></TableCell>
                <TableCell className="text-right font-semibold"><Amount value={fy.epfClosing} /></TableCell>
                <TableCell className="border-l text-right"><Amount value={fy.employerNps} /></TableCell>
                <TableCell className="text-right"><Amount value={fy.npsGrowth} tone="bonus" /></TableCell>
                <TableCell className="text-right font-semibold"><Amount value={fy.npsClosing} /></TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Long-term projection</CardTitle>
          <CardDescription>
            The two modelled years, then a {ret.futureHikePct}% hike every {MONTH_LONG[inputs.hikeMonth - 1]} with the same EPF/NPS percentages and rates.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="projYears" className="text-[13px] font-normal">Years to project</Label>
              <NumberInput id="projYears" value={ret.projectionYears} onChange={(v) => setRetirement({ projectionYears: Math.min(40, Math.max(2, Math.round(v ?? 10))) })} className="w-28" />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="futureHike" className="text-[13px] font-normal">Yearly hike after {inputs.startYear + 1}</Label>
              <NumberInput id="futureHike" unit="pct" value={ret.futureHikePct} onChange={(v) => setRetirement({ futureHikePct: v ?? 0 })} className="w-28" />
            </div>
            <p className="pb-1.5 text-xs text-muted-foreground">2–40 years. Amounts are not adjusted for inflation.</p>
          </div>

          <ChartContainer config={projectionChartConfig} className="aspect-auto h-64 w-full">
            <ComposedChart data={projectionData} margin={{ left: 4, right: 4, top: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis dataKey="fy" tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={8} tickMargin={8} />
              <YAxis tickLine={false} axisLine={false} width={60} tickFormatter={(v: number) => inrShort(v)} />
              <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.5 }} content={<ChartTooltipContent className="min-w-48" formatter={tooltipFormatter(projectionChartConfig)} />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="epf" stackId="a" fill="var(--color-epf)" />
              <Bar dataKey="nps" stackId="a" fill="var(--color-nps)" radius={[3, 3, 0, 0]} />
              <Line dataKey="contributed" type="monotone" stroke="var(--color-contributed)" strokeDasharray="4 4" strokeWidth={2} dot={false} />
            </ComposedChart>
          </ChartContainer>

          <Table className="min-w-[760px] text-[13px]">
            <TableHeader>
              <TableRow>
                <TableHead>Year</TableHead>
                <TableHead className="text-right">Basic</TableHead>
                <TableHead className="text-right">Into EPF</TableHead>
                <TableHead className="text-right">EPF interest</TableHead>
                <TableHead className="text-right">EPF balance</TableHead>
                <TableHead className="text-right">Into NPS</TableHead>
                <TableHead className="text-right">NPS growth</TableHead>
                <TableHead className="text-right">NPS balance</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {r.years.map((y, i) => (
                <TableRow key={y.startYear} className={cn(i === 1 && "border-b-2")}>
                  <TableCell>
                    <span className="flex items-center gap-1.5">
                      {y.label}
                      {i >= 2 && <span className="text-[10px] text-muted-foreground">proj.</span>}
                    </span>
                  </TableCell>
                  <TableCell className="text-right"><Amount value={y.basic} tone="muted" /></TableCell>
                  <TableCell className="text-right"><Amount value={y.employeeEpf + y.employerEpf} /></TableCell>
                  <TableCell className="text-right"><Amount value={y.epfInterest} tone="positive" /></TableCell>
                  <TableCell className="text-right font-medium"><Amount value={y.epfClosing} /></TableCell>
                  <TableCell className="text-right"><Amount value={y.employerNps} /></TableCell>
                  <TableCell className="text-right"><Amount value={y.npsGrowth} tone="bonus" /></TableCell>
                  <TableCell className="text-right font-medium"><Amount value={y.npsClosing} /></TableCell>
                  <TableCell className="text-right font-semibold"><Amount value={y.total} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {taxableInterestYears.length > 0 && (
        <Alert>
          <InfoIcon />
          <AlertTitle>Part of your EPF interest becomes taxable from {taxableInterestYears[0].label}</AlertTitle>
          <AlertDescription>
            Your own EPF contribution goes above {inr(EPF_TAX_FREE_CONTRIBUTION)} that year. Interest on the part above the limit is taxable. It isn't included in the Tax tab.
          </AlertDescription>
        </Alert>
      )}

      <Card size="sm">
        <CardHeader>
          <CardTitle className="text-sm">Good to know</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
            <li>Your EPF share is deducted from your payslip. The employer EPF and NPS shares are part of CTC and never appear in your pay.</li>
            <li>EPF is a fixed, declared rate. NPS is market-linked and can't be withdrawn until 60 (Tier I), so its growth is only an estimate.</li>
            <li>Employer EPF + NPS above {inr(inputs.tax.retirementPerqLimit)} in a year is taxed as a perquisite. The Tax tab already includes this.</li>
            <li>EPF uses a flat % of base (no ₹15,000 wage ceiling), the same as the payslips.</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  )
}
