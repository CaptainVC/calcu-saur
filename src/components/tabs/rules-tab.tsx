import { PlusIcon, RotateCcwIcon, Trash2Icon, TriangleAlertIcon } from "lucide-react"

import { NumberField, NumberInput } from "@/components/fields"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { InputsApi } from "@/hooks/use-inputs"
import { DEFAULT_TAX_RULES } from "@/lib/defaults"
import { inrShort } from "@/lib/format"
import { validateSlabs } from "@/lib/tax"
import type { SurchargeBand, TaxSlab } from "@/lib/types"

function SlabEditor({ slabs, onChange }: { slabs: TaxSlab[]; onChange: (s: TaxSlab[]) => void }) {
  const update = (i: number, patch: Partial<TaxSlab>) => onChange(slabs.map((s, j) => (j === i ? { ...s, ...patch } : s)))
  const remove = (i: number) => onChange(slabs.filter((_, j) => j !== i))
  const add = () => {
    const bounded = slabs.filter((s) => s.upTo !== null)
    const last = bounded.at(-1)
    const next: TaxSlab = { upTo: (last?.upTo ?? 0) + 400000, rate: last?.rate ?? 0 }
    onChange([...bounded, next, ...slabs.filter((s) => s.upTo === null)])
  }
  const problems = validateSlabs(slabs)

  return (
    <div className="flex flex-col gap-3">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>From</TableHead>
            <TableHead>Up to</TableHead>
            <TableHead>Rate</TableHead>
            <TableHead className="w-10" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {slabs.map((s, i) => {
            const from = i === 0 ? 0 : (slabs[i - 1].upTo ?? 0)
            return (
              <TableRow key={i}>
                <TableCell className="text-muted-foreground tabular-nums">{inrShort(from)}</TableCell>
                <TableCell>
                  {s.upTo === null ? (
                    <span className="text-muted-foreground">and above</span>
                  ) : (
                    <NumberInput aria-label={`Slab ${i + 1} upper limit`} unit="inr" value={s.upTo} onChange={(v) => update(i, { upTo: v ?? 0 })} className="w-40" />
                  )}
                </TableCell>
                <TableCell>
                  <NumberInput aria-label={`Slab ${i + 1} rate`} unit="pct" value={s.rate} onChange={(v) => update(i, { rate: v ?? 0 })} className="w-24" />
                </TableCell>
                <TableCell>
                  {s.upTo !== null && slabs.length > 2 && (
                    <Button variant="ghost" size="icon-sm" aria-label={`Remove slab ${i + 1}`} onClick={() => remove(i)}>
                      <Trash2Icon />
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
      <Button variant="outline" size="sm" className="self-start" onClick={add}>
        <PlusIcon /> Add slab
      </Button>
      {problems.length > 0 && (
        <Alert variant="destructive">
          <TriangleAlertIcon />
          <AlertTitle>Check the slabs</AlertTitle>
          <AlertDescription>
            {problems.join(" ")} Results use the slabs sorted by limit until this is fixed.
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}

function SurchargeEditor({ bands, onChange }: { bands: SurchargeBand[]; onChange: (b: SurchargeBand[]) => void }) {
  const update = (i: number, patch: Partial<SurchargeBand>) => onChange(bands.map((b, j) => (j === i ? { ...b, ...patch } : b)))
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Taxable income above</TableHead>
          <TableHead>Surcharge</TableHead>
          <TableHead className="w-10" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {bands.map((b, i) => (
          <TableRow key={i}>
            <TableCell>
              <NumberInput aria-label={`Surcharge threshold ${i + 1}`} unit="inr" value={b.above} onChange={(v) => update(i, { above: v ?? 0 })} className="w-44" />
            </TableCell>
            <TableCell>
              <NumberInput aria-label={`Surcharge rate ${i + 1}`} unit="pct" value={b.rate} onChange={(v) => update(i, { rate: v ?? 0 })} className="w-24" />
            </TableCell>
            <TableCell>
              <Button variant="ghost" size="icon-sm" aria-label={`Remove surcharge band ${i + 1}`} onClick={() => onChange(bands.filter((_, j) => j !== i))}>
                <Trash2Icon />
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export function RulesTab({ api }: { api: InputsApi }) {
  const { inputs, setTax } = api
  const tax = inputs.tax
  const isDefault = JSON.stringify(tax) === JSON.stringify(DEFAULT_TAX_RULES)

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Tax rules</CardTitle>
          <CardDescription>Preset to the new regime for FY 2026-27 and applied to both years. Change them if the Budget does.</CardDescription>
          <CardAction>
            <Button variant="outline" size="sm" disabled={isDefault} onClick={() => setTax(DEFAULT_TAX_RULES)}>
              <RotateCcwIcon /> Reset to FY 2026-27
            </Button>
          </CardAction>
        </CardHeader>
        <CardContent className="grid gap-x-10 gap-y-4 md:grid-cols-2">
          <NumberField id="std" label="Standard deduction" unit="inr" min={0} value={tax.standardDeduction} onChange={(v) => setTax({ standardDeduction: v ?? 0 })} amountHint={false} />
          <NumberField id="cess" label="Health & education cess" unit="pct" min={0} value={tax.cessPct} onChange={(v) => setTax({ cessPct: v ?? 0 })} />
          <NumberField id="rebLimit" label="87A rebate — income limit" unit="inr" min={0} value={tax.rebateIncomeLimit} onChange={(v) => setTax({ rebateIncomeLimit: v ?? 0 })} info="Up to this taxable income, tax is reduced by the rebate. Just above it, marginal relief caps the tax at the income above the limit." />
          <NumberField id="rebMax" label="87A rebate — maximum" unit="inr" min={0} value={tax.rebateMax} onChange={(v) => setTax({ rebateMax: v ?? 0 })} amountHint={false} />
          <NumberField id="npsCap" label="80CCD(2) cap on employer NPS" unit="pct" min={0} value={tax.npsDeductionCapPct} onChange={(v) => setTax({ npsDeductionCapPct: v ?? 0 })} hint="% of base pay" />
          <NumberField id="perq" label="Tax-free employer EPF + NPS limit" unit="inr" min={0} value={tax.retirementPerqLimit} onChange={(v) => setTax({ retirementPerqLimit: v ?? 0 })} info="Section 17(2)(vii): employer contributions to EPF, NPS and superannuation above this in a year are taxed as a perquisite." />
        </CardContent>
      </Card>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Income-tax slabs</CardTitle>
            <CardDescription>The last slab is open-ended.</CardDescription>
          </CardHeader>
          <CardContent>
            <SlabEditor slabs={tax.slabs} onChange={(slabs) => setTax({ slabs })} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Surcharge</CardTitle>
            <CardDescription>Applied on tax above each threshold, with marginal relief so crossing a threshold never costs more than the extra income.</CardDescription>
          </CardHeader>
          <CardContent>
            <SurchargeEditor bands={tax.surcharge} onChange={(surcharge) => setTax({ surcharge })} />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
