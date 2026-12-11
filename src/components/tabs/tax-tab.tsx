import * as React from "react"
import { cn } from "cn"

import { Amount } from "@/components/amount"
import { FySwitcher } from "@/components/tabs/monthly-tab"
import { Badge } from "@/components/ui/badge"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { inr, inrShort, pct } from "@/lib/format"
import type { FyResult, Model } from "@/lib/payroll"
import { taxOn } from "@/lib/tax"
import type { Inputs } from "@/lib/types"

type Line = {
  label: string
  get: (fy: FyResult) => number
  kind?: "total" | "grand" | "sub"
  negate?: boolean
  tone?: "tax" | "positive" | "bonus" | "deduction"
  hidden?: boolean
  format?: (v: number) => string
}

function FyComparison({ model, inputs }: { model: Model; inputs: Inputs }) {
  const anyExcess = model.fy.some((f) => f.retirementExcess > 0)
  const lines: Line[] = [
    { label: "Salary paid (base + HRA)", get: (f) => f.salaryCash },
    { label: "Employer NPS (taxable perquisite)", get: (f) => f.employerNps },
    { label: `Employer EPF + NPS above ${inrShort(inputs.tax.retirementPerqLimit)}`, get: (f) => f.retirementExcess, hidden: !anyExcess },
    { label: "Performance bonus", get: (f) => f.bonus, tone: "bonus" },
    { label: "Gross income", get: (f) => f.grossIncome, kind: "total" },
    { label: "Standard deduction", get: (f) => f.standardDeduction, negate: true, kind: "sub" },
    { label: "80CCD(2) employer NPS", get: (f) => f.npsDeduction, negate: true, kind: "sub" },
    { label: "Taxable income", get: (f) => f.taxableIncome, kind: "total" },
    { label: "Tax on salary (without bonus)", get: (f) => f.taxWithoutBonus, tone: "tax" },
    { label: "Extra tax because of the bonus", get: (f) => f.bonusTax, tone: "tax" },
    { label: "Total tax incl. cess", get: (f) => f.taxTotal, kind: "grand", tone: "tax" },
    { label: "Effective rate (tax ÷ gross income)", get: (f) => f.effectiveRate, kind: "sub", format: (v) => pct(v) },
    { label: "Average tax per month", get: (f) => f.taxTotal / 12, kind: "sub" },
    { label: "Employee EPF", get: (f) => f.employeePf, negate: true, tone: "deduction" },
    { label: "Professional tax", get: (f) => f.professionalTax, negate: true, tone: "deduction" },
    { label: "Share contribution", get: (f) => f.shareContribution, negate: true, tone: "deduction" },
    { label: "Take-home for the year", get: (f) => f.takeHome, kind: "grand", tone: "positive" },
  ]
  const [a, b] = model.fy

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tax by financial year</CardTitle>
        <CardDescription>
          {a.label} includes the {a.startYear} bonus; {b.label} includes the {b.startYear} bonus. Employer NPS is added to income, then deducted under 80CCD(2) up to {inputs.tax.npsDeductionCapPct}% of base.
        </CardDescription>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <Table className="min-w-[560px]">
          <TableHeader>
            <TableRow>
              <TableHead />
              <TableHead className="text-right">{a.label}</TableHead>
              <TableHead className="text-right">{b.label}</TableHead>
              <TableHead className="text-right">Change</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines
              .filter((l) => !l.hidden)
              .map((l) => {
                const va = l.get(a)
                const vb = l.get(b)
                return (
                  <TableRow key={l.label} className={cn(l.kind === "total" && "border-t-2 font-medium", l.kind === "grand" && "border-t-2 bg-muted/40 font-semibold")}>
                    <TableCell className={cn(l.kind === "sub" && "pl-4 text-muted-foreground")}>{l.label}</TableCell>
                    {l.format ? (
                      <>
                        <TableCell className="text-right tabular-nums">{l.format(va)}</TableCell>
                        <TableCell className="text-right tabular-nums">{l.format(vb)}</TableCell>
                        <TableCell />
                      </>
                    ) : (
                      <>
                        <TableCell className="text-right"><Amount value={va} negate={l.negate} tone={l.negate ? "deduction" : l.tone} /></TableCell>
                        <TableCell className="text-right"><Amount value={vb} negate={l.negate} tone={l.negate ? "deduction" : l.tone} /></TableCell>
                        <TableCell className="text-right"><Amount value={l.negate ? va - vb : vb - va} signed tone="muted" /></TableCell>
                      </>
                    )}
                  </TableRow>
                )
              })}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

function SlabWorking({ model, inputs }: { model: Model; inputs: Inputs }) {
  const [idx, setIdx] = React.useState(0)
  const fy = model.fy[idx]
  const t = fy.tax
  const marginalPer100 = taxOn(t.income + 100, inputs.tax) - t.total
  const rebateApplies = t.rebate > 0.5

  return (
    <Card>
      <CardHeader>
        <CardTitle>How the tax is worked out</CardTitle>
        <CardDescription>
          Taxable income of {inr(t.income)} split across the slabs.
        </CardDescription>
        <CardAction>
          <FySwitcher model={model} value={idx} onChange={setIdx} />
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2 text-xs">
          <Badge variant="secondary">Top slab {t.marginalSlabRate}%</Badge>
          <Badge variant="secondary" className="text-tax">
            Next ₹100 of income costs ₹{marginalPer100.toFixed(1)} in tax
          </Badge>
          {t.surchargeRate > 0 && <Badge variant="outline">Surcharge {t.surchargeRate}%</Badge>}
        </div>
        <div className="overflow-x-auto">
          <Table className="min-w-[480px]">
            <TableHeader>
              <TableRow>
                <TableHead>Slab</TableHead>
                <TableHead className="text-right">Rate</TableHead>
                <TableHead className="text-right">Your income in slab</TableHead>
                <TableHead className="text-right">Tax</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {t.slabRows.map((r) => (
                <TableRow key={r.from} className={cn(r.amount === 0 && "text-muted-foreground/60")}>
                  <TableCell className="tabular-nums">
                    {r.to === null ? `Above ${inrShort(r.from)}` : `${inrShort(r.from)} – ${inrShort(r.to)}`}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{r.rate}%</TableCell>
                  <TableCell className="text-right"><Amount value={r.amount} /></TableCell>
                  <TableCell className="text-right"><Amount value={r.tax} tone="tax" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter>
              <TableRow>
                <TableCell colSpan={3}>Slab tax</TableCell>
                <TableCell className="text-right"><Amount value={t.slabTax} /></TableCell>
              </TableRow>
              {(rebateApplies || t.income > inputs.tax.rebateIncomeLimit) && (
                <TableRow>
                  <TableCell colSpan={3} className="font-normal text-muted-foreground">
                    Section 87A rebate{t.income > inputs.tax.rebateIncomeLimit ? " (marginal relief)" : ""}
                  </TableCell>
                  <TableCell className="text-right"><Amount value={t.rebate} negate tone="positive" /></TableCell>
                </TableRow>
              )}
              {t.surchargeRate > 0 && (
                <TableRow>
                  <TableCell colSpan={3} className="font-normal text-muted-foreground">Surcharge ({t.surchargeRate}%, with marginal relief)</TableCell>
                  <TableCell className="text-right"><Amount value={t.surcharge} /></TableCell>
                </TableRow>
              )}
              <TableRow>
                <TableCell colSpan={3} className="font-normal text-muted-foreground">Health & education cess ({inputs.tax.cessPct}%)</TableCell>
                <TableCell className="text-right"><Amount value={t.cess} /></TableCell>
              </TableRow>
              <TableRow>
                <TableCell colSpan={3} className="font-semibold">Total tax · {fy.label}</TableCell>
                <TableCell className="text-right font-semibold"><Amount value={t.total} tone="tax" /></TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </div>
      </CardContent>
    </Card>
  )
}

export function TaxTab({ inputs, model }: { inputs: Inputs; model: Model }) {
  return (
    <div className="grid gap-4 2xl:grid-cols-2">
      <FyComparison inputs={inputs} model={model} />
      <SlabWorking inputs={inputs} model={model} />
    </div>
  )
}
