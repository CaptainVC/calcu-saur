import * as React from "react"
import { cn } from "cn"
import { CheckIcon, PencilIcon, PlusIcon, Trash2Icon, TrendingUpIcon } from "lucide-react"

import { NumberInput } from "@/components/fields"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { InputsApi } from "@/hooks/use-inputs"
import { inr, inrShort } from "@/lib/format"
import { fyIndex, fyMonth, MONTH_NAMES, sortedPeriods, structureAt, timelineLabels } from "@/lib/payroll"
import type { PayPeriod } from "@/lib/types"

// Literal class names so Tailwind picks them up. The current period is always green.
const ACCENTS = [
  { band: "bg-tax/20 text-tax", dot: "bg-tax", top: "before:bg-tax" },
  { band: "bg-bonus/20 text-bonus", dot: "bg-bonus", top: "before:bg-bonus" },
  { band: "bg-deduction/20 text-deduction", dot: "bg-deduction", top: "before:bg-deduction" },
]
const CURRENT_ACCENT = { band: "bg-positive/20 text-positive", dot: "bg-positive", top: "before:bg-positive" }

const accentFor = (i: number, count: number) => (i === count - 1 ? CURRENT_ACCENT : ACCENTS[i % ACCENTS.length])

function spanLabel(startYear: number, from: number, to: number | null) {
  const a = fyMonth(startYear, from)
  if (to === null) return `${a.label} onwards`
  const b = fyMonth(startYear, to)
  if (from === to) return a.label
  return a.year === b.year ? `${MONTH_NAMES[a.month - 1]} – ${b.label}` : `${a.label} – ${b.label}`
}

/** What changed between two consecutive periods, as short chips for the connector. */
function changesBetween(a: PayPeriod, b: PayPeriod): string[] {
  const out: string[] = []
  if (a.base !== b.base) {
    const pct = a.base > 0 ? ((b.base / a.base - 1) * 100).toFixed(1) : null
    out.push(`Base ${b.base > a.base ? "+" : "−"}${inrShort(Math.abs(b.base - a.base)).replace("−", "")}${pct ? ` (${b.base > a.base ? "+" : ""}${pct}%)` : ""}`)
  }
  if (a.hraPct !== b.hraPct) out.push(`HRA ${a.hraPct}% → ${b.hraPct}%`)
  if (a.employerNpsPct !== b.employerNpsPct) out.push(`NPS ${a.employerNpsPct}% → ${b.employerNpsPct}%`)
  if (a.targetBonusPct !== b.targetBonusPct) out.push(`Bonus ${a.targetBonusPct}% → ${b.targetBonusPct}%`)
  return out.length ? out : ["No change"]
}

function Connector({ changes, label }: { changes: string[]; label?: string }) {
  return (
    <div className="flex shrink-0 items-center gap-3 py-1 pl-6 lg:w-32 lg:flex-col lg:justify-center lg:gap-1.5 lg:p-0" aria-hidden="true">
      {/* Horizontal arrow on wide screens, vertical on narrow ones. */}
      <svg viewBox="0 0 112 14" className="hidden h-3.5 w-full overflow-visible lg:order-2 lg:block">
        <line x1="2" y1="7" x2="100" y2="7" className="pay-flow-line" stroke="var(--positive)" strokeWidth="2" strokeLinecap="round" />
        <path d="M98 1.5 L109 7 L98 12.5" fill="none" stroke="var(--positive)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <svg viewBox="0 0 14 48" className="h-12 w-3.5 shrink-0 overflow-visible lg:hidden">
        <line x1="7" y1="2" x2="7" y2="38" className="pay-flow-line" stroke="var(--positive)" strokeWidth="2" strokeLinecap="round" />
        <path d="M1.5 36 L7 46 L12.5 36" fill="none" stroke="var(--positive)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div className="flex flex-wrap gap-1 lg:order-1 lg:flex-col lg:items-center">
        {label && <span className="text-[10px] font-medium text-muted-foreground">{label}</span>}
        {changes.map((c) => (
          <span key={c} className="rounded-full border bg-background px-1.5 py-px text-[10px] whitespace-nowrap text-muted-foreground">
            {c}
          </span>
        ))}
      </div>
    </div>
  )
}

function Field({ id, label, children, className }: { id?: string; label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <Label htmlFor={id} className="text-[11px] font-normal text-muted-foreground">
        {label}
      </Label>
      {children}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col rounded-md bg-muted/50 px-2 py-1">
      <span className="text-[10px] text-muted-foreground">{label}</span>
      <span className="text-[13px] font-medium tabular-nums">{value}</span>
    </div>
  )
}

function PeriodCard({
  period,
  index,
  count,
  until,
  startYear,
  usedMonths,
  editing,
  onEdit,
  onChange,
  onRemove,
}: {
  period: PayPeriod
  index: number
  count: number
  until: number | null
  startYear: number
  usedMonths: Set<number>
  editing: boolean
  onEdit: (editing: boolean) => void
  onChange: (patch: Partial<PayPeriod>) => void
  onRemove: () => void
}) {
  const accent = accentFor(index, count)
  const isCurrent = index === count - 1
  const monthly = period.base / 12
  const months = until === null ? null : until - period.fromMonth + 1
  const monthItems = Array.from({ length: 11 }, (_, i) => ({ value: String(i + 1), label: fyMonth(startYear, i + 1).label }))
  const name = period.label || `Pay period ${index + 1}`

  return (
    <div
      className={cn(
        "relative flex min-w-0 flex-1 flex-col gap-3 overflow-hidden rounded-xl border bg-card p-3.5 pt-4 transition-shadow lg:min-w-60 lg:basis-0",
        "before:absolute before:inset-x-0 before:top-0 before:h-1",
        accent.top,
        isCurrent && "ring-1 ring-positive/40",
        editing && "shadow-lg ring-1 ring-ring/40"
      )}
    >
      <div className="flex items-start gap-2">
        <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", accent.dot)} />
        <div className="min-w-0 flex-1">
          {editing ? (
            <Input
              aria-label={`Name of ${name}`}
              value={period.label}
              placeholder="e.g. New role"
              onValueChange={(v) => onChange({ label: v })}
              className="h-7 px-1.5 text-sm font-medium"
            />
          ) : (
            <div className="truncate text-sm font-semibold">{name}</div>
          )}
          <div className="text-xs text-muted-foreground">
            {spanLabel(startYear, period.fromMonth, until)}
            {months !== null && ` · ${months} month${months === 1 ? "" : "s"}`}
          </div>
        </div>
        {isCurrent && <Badge variant="secondary" className="h-4 px-1.5 text-[10px] text-positive">Current</Badge>}
        <Button variant={editing ? "secondary" : "ghost"} size="icon-xs" aria-label={editing ? `Done editing ${name}` : `Edit ${name}`} aria-expanded={editing} onClick={() => onEdit(!editing)}>
          {editing ? <CheckIcon /> : <PencilIcon />}
        </Button>
      </div>

      {editing ? (
        <div className="grid grid-cols-6 gap-2">
          <Field label="Starts in" className="col-span-6">
            {index === 0 ? (
              <div className="flex h-8 items-center rounded-lg border border-dashed px-2.5 text-[13px] text-muted-foreground">
                {fyMonth(startYear, 0).label} (start of tracking)
              </div>
            ) : (
              <Select items={monthItems} value={String(period.fromMonth)} onValueChange={(v) => v !== null && onChange({ fromMonth: Number(v) })}>
                <SelectTrigger className="w-full" aria-label={`${name} starts in`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {monthItems.map((m) => (
                    <SelectItem key={m.value} value={m.value} disabled={usedMonths.has(Number(m.value)) && Number(m.value) !== period.fromMonth}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Field>
          <Field id={`pp-base-${index}`} label={`Annual base · ${inrShort(period.base)}`} className="col-span-6">
            <NumberInput id={`pp-base-${index}`} unit="inr" value={period.base} onChange={(v) => onChange({ base: v ?? 0 })} className="w-full" />
          </Field>
          <Field id={`pp-hra-${index}`} label="HRA" className="col-span-2">
            <NumberInput id={`pp-hra-${index}`} unit="pct" value={period.hraPct} onChange={(v) => onChange({ hraPct: v ?? 0 })} className="w-full" />
          </Field>
          <Field id={`pp-nps-${index}`} label="NPS" className="col-span-2">
            <NumberInput id={`pp-nps-${index}`} unit="pct" value={period.employerNpsPct} onChange={(v) => onChange({ employerNpsPct: v ?? 0 })} className="w-full" />
          </Field>
          <Field id={`pp-bonus-${index}`} label="Target bonus" className="col-span-2">
            <NumberInput id={`pp-bonus-${index}`} unit="pct" value={period.targetBonusPct} onChange={(v) => onChange({ targetBonusPct: v ?? 0 })} className="w-full" />
          </Field>
          {index > 0 && (
            <Button variant="ghost" size="sm" className="col-span-6 justify-self-start text-deduction hover:text-deduction" onClick={onRemove}>
              <Trash2Icon /> Remove this pay change
            </Button>
          )}
        </div>
      ) : (
        <button type="button" className="flex flex-col gap-2.5 text-left outline-none" onClick={() => onEdit(true)} aria-label={`Edit ${name}`}>
          <div>
            <div className="text-xl font-semibold tracking-tight tabular-nums">{inr(period.base)}</div>
            <div className="text-xs text-muted-foreground">annual base · {inr(monthly)}/month</div>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <Stat label="HRA" value={`${period.hraPct}%`} />
            <Stat label="NPS" value={`${period.employerNpsPct}%`} />
            <Stat label="Bonus" value={`${period.targetBonusPct}%`} />
          </div>
          <div className="flex items-baseline justify-between border-t pt-2 text-xs">
            <span className="text-muted-foreground">Fixed pay / month</span>
            <span className="font-medium tabular-nums">{inr(monthly * (1 + period.hraPct / 100))}</span>
          </div>
        </button>
      )}
    </div>
  )
}

/** Apr–Mar band coloured by pay period, with the hike marked. */
function YearBand({ periods, startYear, hikeIdx }: { periods: PayPeriod[]; startYear: number; hikeIdx: number }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="grid grid-cols-12 gap-px text-center text-[10px] text-muted-foreground">
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i}>{MONTH_NAMES[fyMonth(startYear, i).month - 1]}</span>
        ))}
      </div>
      <div className="grid grid-cols-12 gap-1">
        {periods.map((p, i) => {
          const end = i < periods.length - 1 ? periods[i + 1].fromMonth : 12
          const accent = accentFor(i, periods.length)
          return (
            <div
              key={i}
              style={{ gridColumn: `${p.fromMonth + 1} / ${end + 1}` }}
              className={cn("relative h-8 overflow-hidden rounded-md px-2 text-[11px] leading-8 font-medium", accent.band)}
              title={p.label}
            >
              <span className="truncate">{end - p.fromMonth >= 2 ? p.label || `Period ${i + 1}` : ""}</span>
            </div>
          )
        })}
      </div>
      {hikeIdx < 12 && (
        <div className="grid grid-cols-12 gap-1">
          <div style={{ gridColumn: `${hikeIdx + 1} / 13` }} className="flex items-center gap-1 rounded-md border border-dashed border-positive/50 px-2 py-0.5 text-[10px] text-positive">
            <TrendingUpIcon className="size-3" /> hike
          </div>
        </div>
      )}
    </div>
  )
}

export function PayTimelineTab({ api }: { api: InputsApi }) {
  const { inputs } = api
  const periods = sortedPeriods(inputs)
  const t = timelineLabels(inputs)
  const k = fyIndex(inputs.hikeMonth)
  const [editing, setEditing] = React.useState<number | null>(null)
  const used = new Set(periods.map((p) => p.fromMonth))
  const last = periods.at(-1)!
  const nextFree = Array.from({ length: 11 }, (_, i) => i + 1).find((m) => m > last.fromMonth && !used.has(m))

  const commit = (next: PayPeriod[]) => api.set("payPeriods", [...next].sort((a, b) => a.fromMonth - b.fromMonth))
  const update = (i: number, patch: Partial<PayPeriod>) => {
    const next = periods.map((p, j) => (j === i ? { ...p, ...patch } : p))
    commit(next)
    // Keep the edited card open even if a new start month re-orders the list.
    if (patch.fromMonth !== undefined) setEditing([...next].sort((a, b) => a.fromMonth - b.fromMonth).indexOf(next[i]))
  }
  const remove = (i: number) => {
    commit(periods.filter((_, j) => j !== i))
    setEditing(null)
  }
  const add = () => {
    if (nextFree === undefined) return
    commit([...periods, { ...last, fromMonth: nextFree, label: "Pay change" }])
    setEditing(periods.length)
  }

  const hikes = [
    { when: t.hike1From, pct: inputs.y1.hikePct, base: structureAt(inputs, k).base },
    { when: t.hike2From, pct: inputs.y2.hikePct, base: structureAt(inputs, k + 12).base },
  ]

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Pay timeline · {t.fy1}</CardTitle>
          <CardDescription>
            Each card is the pay structure from that month until the next change. Click a card to edit it. The current one carries into later years with the hikes on top.
          </CardDescription>
          <CardAction>
            <Button variant="outline" size="sm" disabled={nextFree === undefined} onClick={add}>
              <PlusIcon /> Add pay change
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <div className="-mx-1 overflow-x-auto px-1 pb-1">
            <div className="flex flex-col items-stretch lg:flex-row">
              {periods.map((p, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <Connector changes={changesBetween(periods[i - 1], p)} label={fyMonth(inputs.startYear, p.fromMonth).label} />}
                  <PeriodCard
                    period={p}
                    index={i}
                    count={periods.length}
                    until={i < periods.length - 1 ? periods[i + 1].fromMonth - 1 : null}
                    startYear={inputs.startYear}
                    usedMonths={used}
                    editing={editing === i}
                    onEdit={(on) => setEditing(on ? i : null)}
                    onChange={(patch) => update(i, patch)}
                    onRemove={() => remove(i)}
                  />
                </React.Fragment>
              ))}
            </div>
          </div>
          <YearBand periods={periods} startYear={inputs.startYear} hikeIdx={k} />
        </CardContent>
      </Card>

      <Card size="sm">
        <CardHeader>
          <CardTitle className="text-sm">After the timeline</CardTitle>
          <CardDescription>Hikes set in the sidebar, applied to the current pay.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-md border px-2 py-1 tabular-nums">
              {last.label || "Current"} · <span className="font-medium">{inrShort(last.base)}</span>
            </span>
            {hikes.map((h) => (
              <React.Fragment key={h.when}>
                <svg viewBox="0 0 40 10" className="h-2.5 w-8 overflow-visible" aria-hidden="true">
                  <line x1="1" y1="5" x2="32" y2="5" className="pay-flow-line" stroke="var(--positive)" strokeWidth="1.5" />
                  <path d="M30 1 L38 5 L30 9" fill="none" stroke="var(--positive)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="rounded-md border border-dashed border-positive/50 px-2 py-1 tabular-nums">
                  {h.when} · <span className="text-positive">+{h.pct}%</span> · <span className="font-medium">{inrShort(h.base)}</span>
                </span>
              </React.Fragment>
            ))}
            <span className="text-muted-foreground">then +{inputs.retirement.futureHikePct}%/year in the EPF & NPS projection</span>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
