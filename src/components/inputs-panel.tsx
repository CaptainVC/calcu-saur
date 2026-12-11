import { BriefcaseBusinessIcon, CalendarClockIcon, ChevronRightIcon, PiggyBankIcon, TrendingUpIcon, WalletIcon } from "lucide-react"

import { NumberField, SelectField, SwitchField } from "@/components/fields"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Card } from "@/components/ui/card"
import type { InputsApi } from "@/hooks/use-inputs"
import { inr, inrShort } from "@/lib/format"
import { type BonusResult, fyMonth, MONTH_LONG, type Model, sortedPeriods, timelineLabels } from "@/lib/payroll"
import type { BonusBasis, BonusTdsMode, CtcYearInputs, PayoutMonth } from "@/lib/types"

const PAYOUT_MONTHS = ([1, 2, 3] as const).map((m) => ({ value: String(m), label: MONTH_LONG[m - 1] }))

const BONUS_BASES: { value: BonusBasis; label: string }[] = [
  { value: "yearEnd", label: "Pre-hike base" },
  { value: "prorated", label: "Pro-rated" },
  { value: "custom", label: "Custom" },
]

// On small screens start collapsed so results stay close to the top.
const DEFAULT_OPEN =
  typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches ? ["structure", "y1"] : []

function SectionTitle({ icon: Icon, title, subtitle }: { icon: typeof WalletIcon; title: string; subtitle?: string }) {
  return (
    <span className="flex items-start gap-2.5">
      <Icon className="mt-0.5 size-4 text-muted-foreground" />
      <span className="flex flex-col gap-0.5">
        <span>{title}</span>
        {subtitle && <span className="text-xs font-normal text-muted-foreground">{subtitle}</span>}
      </span>
    </span>
  )
}

function BonusFormula({ detail, year }: { detail: BonusResult; year: CtcYearInputs }) {
  return (
    <div className="-mt-1 flex flex-col gap-0.5 rounded-md bg-muted/60 px-2.5 py-1.5 text-xs text-muted-foreground tabular-nums">
      {year.bonusBasis === "prorated" && detail.segments.length > 1 ? (
        detail.segments.map((s) => {
          const [fromMonth, fromYear] = s.from.split(" ")
          const span = s.from === s.to ? s.from : fromYear === s.to.split(" ")[1] ? `${fromMonth} – ${s.to}` : `${s.from} – ${s.to}`
          return (
            <span key={s.from}>
              {span}: {s.months} mo × {inrShort(s.base)} × {s.targetPct}%
            </span>
          )
        })
      ) : (
        <span>
          {inr(detail.effectiveBase)} × {detail.segments.at(-1)?.targetPct ?? 0}%
        </span>
      )}
      <span>
        = target {inr(detail.target)} × {year.companyScore} × {year.ratingFactor} = <span className="font-medium text-bonus">{inr(detail.amount)}</span>
      </span>
    </div>
  )
}

function BonusFields({ api, model, which }: { api: InputsApi; model: Model; which: "y1" | "y2" }) {
  const year = api.inputs[which]
  const idx = which === "y1" ? 0 : 1
  const detail = model.bonusDetails[idx]
  return (
    <>
      <SelectField<BonusBasis>
        label="Bonus calculated on"
        value={year.bonusBasis}
        items={BONUS_BASES}
        onChange={(v) => api.setYear(which, { bonusBasis: v, bonusBase: v === "custom" ? (year.bonusBase ?? Math.round(detail.effectiveBase)) : year.bonusBase })}
        info="Pre-hike base: the base at the end of the CTC year, just before the hike (the payslip that month already uses the hiked base). Pro-rated: each month of the CTC year counts at the base in force that month. Custom: a base you type."
      />
      {year.bonusBasis === "custom" && (
        <NumberField id={`bb-${which}`} label="Bonus base pay" unit="inr" min={0} value={year.bonusBase} onChange={(v) => api.setYear(which, { bonusBase: v ?? 0 })} />
      )}
      <NumberField id={`cps-${which}`} label="Company score" info="Company performance multiplier announced for the year." unit="times" min={0} value={year.companyScore} onChange={(v) => api.setYear(which, { companyScore: v ?? 0 })} />
      <NumberField id={`prf-${which}`} label="Your rating factor" unit="times" min={0} value={year.ratingFactor} onChange={(v) => api.setYear(which, { ratingFactor: v ?? 0 })} />
      <BonusFormula detail={detail} year={year} />
    </>
  )
}

export function InputsPanel({ api, model, onOpenTimeline }: { api: InputsApi; model: Model; onOpenTimeline: () => void }) {
  const { inputs, set, setYear, setRetirement } = api
  const ret = inputs.retirement
  const t = timelineLabels(inputs)
  const k = model.fy[0].monthsBeforeHike
  const periods = sortedPeriods(inputs)
  const current = periods.at(-1)!

  return (
    <Card className="gap-0 py-0">
      <div className="border-b px-4 py-3">
        <h2 className="text-sm font-semibold">Your inputs</h2>
        <p className="text-xs text-muted-foreground">Tracking starts 1 Apr {inputs.startYear}. Saved in this browser.</p>
      </div>
      <Accordion multiple defaultValue={DEFAULT_OPEN} className="px-4">
        <AccordionItem value="structure">
          <AccordionTrigger className="hover:no-underline">
            <SectionTitle icon={WalletIcon} title="Salary structure" subtitle="Current pay, EPF and gratuity" />
          </AccordionTrigger>
          <AccordionContent className="flex flex-col gap-3.5 pt-1 pb-4">
            <button
              type="button"
              onClick={onOpenTimeline}
              className="group/current flex flex-col gap-1.5 rounded-lg border bg-muted/30 p-2.5 text-left outline-none transition-colors hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-positive" />
                  {current.label || "Current pay"} · since {fyMonth(inputs.startYear, current.fromMonth).label}
                </span>
                <span className="flex items-center gap-0.5 text-foreground/80 group-hover/current:text-foreground">
                  {periods.length > 1 ? `${periods.length} periods` : "Edit"} <ChevronRightIcon className="size-3.5" />
                </span>
              </span>
              <span className="text-base font-semibold tabular-nums">{inr(current.base)}</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                HRA {current.hraPct}% · NPS {current.employerNpsPct}% · Target bonus {current.targetBonusPct}%
              </span>
            </button>
            <NumberField id="erpf" label="Employer EPF" unit="pct" min={0} value={inputs.employerPfPct} onChange={(v) => set("employerPfPct", v ?? 0)} hint="% of base · part of CTC, not paid out" />
            <NumberField id="eepf" label="Employee EPF" unit="pct" min={0} value={inputs.employeePfPct} onChange={(v) => set("employeePfPct", v ?? 0)} hint="% of base · deducted from every payslip" />
            <NumberField id="grat" label="Gratuity" unit="pct" min={0} value={inputs.gratuityPct} onChange={(v) => set("gratuityPct", v ?? 0)} hint="% of base · part of CTC, not paid out" />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="y1">
          <AccordionTrigger className="hover:no-underline">
            <SectionTitle icon={BriefcaseBusinessIcon} title={`${t.ctc1} — bonus & hike`} subtitle={`${t.ctc1Span} · bonus paid ${t.bonus1Paid}`} />
          </AccordionTrigger>
          <AccordionContent className="flex flex-col gap-3.5 pt-1 pb-4">
            <BonusFields api={api} model={model} which="y1" />
            <NumberField id="hike1" label={`Hike from ${t.hike1From}`} unit="pct" value={inputs.y1.hikePct} onChange={(v) => setYear("y1", { hikePct: v ?? 0 })} hint={`Base ${inr(model.bases[0])} → ${inr(model.bases[1])}`} amountHint={false} />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="y2">
          <AccordionTrigger className="hover:no-underline">
            <SectionTitle icon={TrendingUpIcon} title={`${t.ctc2} — bonus & hike`} subtitle={`${t.ctc2Span} · bonus paid ${t.bonus2Paid}`} />
          </AccordionTrigger>
          <AccordionContent className="flex flex-col gap-3.5 pt-1 pb-4">
            <BonusFields api={api} model={model} which="y2" />
            <NumberField id="hike2" label={`Hike from ${t.hike2From}`} unit="pct" value={inputs.y2.hikePct} onChange={(v) => setYear("y2", { hikePct: v ?? 0 })} hint={`Only affects the last ${12 - k} month${12 - k === 1 ? "" : "s"} of ${t.fy2}`} amountHint={false} />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="retirement">
          <AccordionTrigger className="hover:no-underline">
            <SectionTitle icon={PiggyBankIcon} title="EPF & NPS savings" subtitle={`Balances on 1 Apr ${inputs.startYear}, interest and returns`} />
          </AccordionTrigger>
          <AccordionContent className="flex flex-col gap-3.5 pt-1 pb-4">
            <NumberField id="epfOpen" label={`EPF balance on 1 Apr ${inputs.startYear}`} unit="inr" min={0} value={ret.epfOpening} onChange={(v) => setRetirement({ epfOpening: v ?? 0 })} info="Your EPF passbook balance (employee + employer share) at the start of the first financial year." />
            <NumberField id="npsOpen" label={`NPS balance on 1 Apr ${inputs.startYear}`} unit="inr" min={0} value={ret.npsOpening} onChange={(v) => setRetirement({ npsOpening: v ?? 0 })} info="Your NPS Tier I value at the start of the first financial year. Zero if corporate NPS started later." />
            <NumberField id="epfRate" label="EPF interest rate" unit="pct" min={0} max={20} value={ret.epfRatePct} onChange={(v) => setRetirement({ epfRatePct: v ?? 0 })} hint="Declared by EPFO each year (8.25% recently)" />
            <NumberField id="npsRet" label="NPS expected return" unit="pct" min={-20} max={30} value={ret.npsReturnPct} onChange={(v) => setRetirement({ npsReturnPct: v ?? 0 })} hint="Market-linked, so this is an assumption" />
            <SwitchField
              id="eps"
              label="Part of employer EPF goes to EPS"
              checked={ret.epsEnabled}
              onChange={(v) => setRetirement({ epsEnabled: v })}
              hint={ret.epsEnabled ? "₹1,250/month goes to the pension scheme, not your EPF balance" : "Off if you joined after Sep 2014 with basic above ₹15,000"}
            />
          </AccordionContent>
        </AccordionItem>

        <AccordionItem value="payroll">
          <AccordionTrigger className="hover:no-underline">
            <SectionTitle icon={CalendarClockIcon} title="Payroll & timeline" subtitle="When hikes and bonuses land, professional tax" />
          </AccordionTrigger>
          <AccordionContent className="flex flex-col gap-3.5 pt-1 pb-4">
            <NumberField id="startYear" label="First financial year starts" unit="year" min={2000} max={2100} value={inputs.startYear} onChange={(v) => set("startYear", Math.round(v ?? 2026))} hint={`${t.fy1} = Apr ${inputs.startYear} – Mar ${inputs.startYear + 1}`} amountHint={false} />
            <SelectField label="Hike takes effect in" value={String(inputs.hikeMonth)} items={PAYOUT_MONTHS} onChange={(v) => set("hikeMonth", Number(v) as PayoutMonth)} hint="Also the month a CTC year starts" />
            <SelectField label="Bonus is paid in" value={String(inputs.bonusMonth)} items={PAYOUT_MONTHS} onChange={(v) => set("bonusMonth", Number(v) as PayoutMonth)} />
            <SelectField<BonusTdsMode>
              label="TDS on bonus"
              value={inputs.bonusTdsMode}
              items={[
                { value: "single", label: "Bonus month" },
                { value: "spread", label: "Spread to March" },
              ]}
              onChange={(v) => set("bonusTdsMode", v)}
              info="Most payrolls recover the full tax on the bonus in the month it is paid. Some spread it over the remaining months of the financial year."
            />
            <NumberField id="pt" label="Professional tax / month" unit="inr" min={0} value={inputs.ptMonthly} onChange={(v) => set("ptMonthly", v ?? 0)} amountHint={false} />
            <NumberField id="ptFeb" label="Professional tax in February" unit="inr" min={0} value={inputs.ptFebruary} onChange={(v) => set("ptFebruary", v ?? 0)} hint="₹300 in Maharashtra" amountHint={false} />
            <p className="rounded-md bg-muted/60 px-2.5 py-1.5 text-xs text-muted-foreground">
              Got payslips? Enter the actual TDS for each month in the <span className="font-medium text-foreground">Monthly</span> tab; the rest of the year re-estimates from there.
            </p>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </Card>
  )
}
