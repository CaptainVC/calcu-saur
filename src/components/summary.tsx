import { cn } from "cn"
import { ArrowDownRightIcon, ArrowUpRightIcon } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { inr, inrShort, pct, pctSigned } from "@/lib/format"
import { currentMonthIndex, fyMonth, type Model, sortedPeriods, timelineLabels } from "@/lib/payroll"
import type { Inputs } from "@/lib/types"

function Kpi({
  label,
  value,
  sub,
  delta,
  tone,
}: {
  label: string
  value: string
  sub: React.ReactNode
  delta?: { text: string; up: boolean } | null
  tone?: "positive" | "bonus" | "tax"
}) {
  return (
    <Card size="sm" className="gap-1.5">
      <CardHeader className="gap-0.5">
        <CardDescription className="text-xs">{label}</CardDescription>
        <CardTitle
          className={cn(
            "text-2xl font-semibold tracking-tight tabular-nums group-data-[size=sm]/card:text-2xl",
            tone === "positive" && "text-positive",
            tone === "bonus" && "text-bonus",
            tone === "tax" && "text-tax"
          )}
        >
          {value}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        {delta && (
          <Badge variant="outline" className={cn("tabular-nums", delta.up ? "text-positive" : "text-deduction")}>
            {delta.up ? <ArrowUpRightIcon /> : <ArrowDownRightIcon />}
            {delta.text}
          </Badge>
        )}
        <span>{sub}</span>
      </CardContent>
    </Card>
  )
}

export function KpiStrip({ inputs, model }: { inputs: Inputs; model: Model }) {
  const t = timelineLabels(inputs)
  const [fy1, fy2] = model.fy
  const k = fy1.monthsBeforeHike
  // Follow today's payslip while inside the modelled years; otherwise show the last month before the hike.
  const nowIdx = currentMonthIndex(inputs)
  const now = nowIdx !== null ? model.fy[Math.floor(nowIdx / 12)].months[nowIdx % 12] : fy1.months[Math.max(0, k - 1)]
  // The hike lands inside FY1 (Jan–Mar); skip the bonus month so the figure is a regular payslip.
  const afterHike = fy1.months.find((m, i) => i >= k && !m.isBonusMonth) ?? fy2.months[0]
  const bonusMonth = fy1.months.find((m) => m.isBonusMonth)!
  const ctcChange = model.ctc[1].ctc / model.ctc[0].ctc - 1
  const monthChange = afterHike.net - now.net

  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,11.5rem),1fr))] gap-3">
      <Kpi
        label={nowIdx !== null ? `In-hand · this month` : "In-hand · regular month"}
        value={inr(now.net)}
        tone={now.isBonusMonth ? "bonus" : "positive"}
        sub={`${now.label} payslip · ${now.tdsActual ? "TDS from payslip" : "TDS estimated"}`}
      />
      <Kpi
        label="In-hand · after the hike"
        value={inr(afterHike.net)}
        tone="positive"
        delta={{ text: inr(Math.abs(monthChange)), up: monthChange >= 0 }}
        sub={`from ${afterHike.label} (est.)`}
      />
      <Kpi
        label={`In-hand · ${bonusMonth.label}`}
        value={inr(bonusMonth.net)}
        tone="bonus"
        sub={`bonus ${inrShort(fy1.bonus)} − tax ${inrShort(bonusMonth.bonusTds)}`}
      />
      <Kpi
        label={`Take-home · ${t.fy1}`}
        value={inr(fy1.takeHome)}
        sub={`tax ${inrShort(fy1.taxTotal)} · ${pct(fy1.effectiveRate)} effective`}
      />
      <Kpi
        label={`${t.ctc2} (expected)`}
        value={inr(model.ctc[1].ctc)}
        delta={Number.isFinite(ctcChange) ? { text: pctSigned(ctcChange), up: ctcChange >= 0 } : null}
        sub={`vs ${inrShort(model.ctc[0].ctc)} in ${t.ctc1}`}
      />
    </div>
  )
}

/** Two financial years laid against the CTC years, with hike and bonus markers. */
export function TimelineCard({ inputs, model }: { inputs: Inputs; model: Model }) {
  const t = timelineLabels(inputs)
  const y = inputs.startYear
  const k = model.fy[0].monthsBeforeHike
  const bonusIdx = model.fy[0].months.findIndex((m) => m.isBonusMonth)
  const months = Array.from({ length: 24 }, (_, i) => fyMonth(y + Math.floor(i / 12), i % 12))
  const changes = sortedPeriods(inputs).filter((p) => p.fromMonth > 0)
  const nowIdx = currentMonthIndex(inputs)

  const ctcBands = [
    { start: 0, end: k, label: k >= 3 ? t.ctc1 : "", cls: "bg-chart-2/25" },
    { start: k, end: 12 + k, label: t.ctc2, cls: "bg-bonus/20" },
    { start: 12 + k, end: 24, label: 24 - (12 + k) >= 3 ? `CTC ${y + 2}` : "", cls: "bg-chart-2/25" },
  ].filter((b) => b.end > b.start)

  const col = (start: number, end: number) => ({ gridColumn: `${start + 1} / ${end + 1}` })
  const grid = { gridTemplateColumns: "repeat(24, minmax(0, 1fr))" }

  return (
    <Card>
      <CardHeader>
        <CardTitle>How CTC years map to tax years</CardTitle>
        <CardDescription>
          A CTC year runs {t.ctcMonths}, but income tax works on Apr–Mar. So each financial year mixes salaries from different CTC years and one bonus.
        </CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <div className="flex min-w-[640px] flex-col gap-1.5 text-[11px]">
          <div className="grid gap-px" style={grid}>
            {months.map((m, i) => (
              <div key={i} className={cn("text-center text-muted-foreground", m.month === 1 && "font-medium text-foreground")}>
                {m.label[0]}
                {m.month === 1 && <div className="text-[10px]">{m.year}</div>}
              </div>
            ))}
          </div>
          <div className="grid gap-1" style={grid}>
            {[t.fy1, t.fy2].map((label, i) => (
              <div key={label} style={col(i * 12, i * 12 + 12)} className="rounded-md bg-primary/10 px-2 py-1.5 text-center font-medium">
                {label} <span className="font-normal text-muted-foreground">· tax {inrShort(model.fy[i].taxTotal)}</span>
              </div>
            ))}
          </div>
          <div className="grid gap-1" style={grid}>
            {ctcBands.map((b) => (
              <div key={b.start} style={col(b.start, b.end)} className={cn("truncate rounded-md px-2 py-1.5 text-center", b.cls)}>
                {b.label}
              </div>
            ))}
          </div>
          <div className="grid gap-px" style={grid}>
            {months.map((_, i) => {
              const idx = i % 12
              const hike = idx === k && k < 12
              const bonus = idx === bonusIdx
              const change = i < 12 ? changes.find((p) => p.fromMonth === i) : undefined
              return (
                <div key={i} className="flex flex-col items-center gap-0.5">
                  {nowIdx === i && <span className="rounded bg-primary px-1 text-[10px] font-medium text-primary-foreground">now</span>}
                  {change && <span title={change.label} className="rounded bg-tax/15 px-1 text-tax">◆</span>}
                  {hike && <span className="rounded bg-positive/15 px-1 text-positive">↑</span>}
                  {bonus && <span className="rounded bg-bonus/15 px-1 text-bonus">₹</span>}
                </div>
              )
            })}
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs text-muted-foreground">
            {changes.length > 0 && (
              <span>
                <span className="text-tax">◆</span> pay change: {changes.map((p) => `${fyMonth(y, p.fromMonth).label} (${p.label || "pay change"})`).join(", ")}
              </span>
            )}
            <span><span className="text-positive">↑</span> hike: +{inputs.y1.hikePct}% from {t.hike1From}, +{inputs.y2.hikePct}% from {t.hike2From}</span>
            <span><span className="text-bonus">₹</span> bonus: {t.ctc1} → {t.bonus1Paid} ({t.fy1Short}), {t.ctc2} → {t.bonus2Paid} ({t.fy2Short})</span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
