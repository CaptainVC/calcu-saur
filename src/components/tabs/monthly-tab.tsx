import * as React from "react"
import { cn } from "cn"
import { InfoIcon, PencilLineIcon } from "lucide-react"

import { Amount } from "@/components/amount"
import { NumberInput, SwitchField } from "@/components/fields"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { inr } from "@/lib/format"
import type { InputsApi } from "@/hooks/use-inputs"
import { currentMonthIndex, SHARE_PLAN, type FyResult, type Model } from "@/lib/payroll"

export function YearSwitcher({ labels, value, onChange }: { labels: string[]; value: number; onChange: (i: number) => void }) {
  return (
    <ToggleGroup
      variant="outline"
      size="sm"
      spacing={0}
      value={[String(value)]}
      onValueChange={(v) => v[0] !== undefined && onChange(Number(v[0]))}
      aria-label="Financial year"
    >
      {labels.map((label, i) => (
        <ToggleGroupItem key={label} value={String(i)} className="px-3">
          {label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}

export function FySwitcher({ model, value, onChange }: { model: Model; value: number; onChange: (i: number) => void }) {
  return <YearSwitcher labels={model.fy.map((f) => f.label)} value={value} onChange={onChange} />
}

function TdsExplainer({ fy }: { fy: FyResult }) {
  return (
    <ul className="list-disc space-y-1 pl-5 text-xs text-muted-foreground">
      {fy.actualTdsMonths > 0 && (
        <li>
          {fy.actualTdsMonths} month{fy.actualTdsMonths === 1 ? "" : "s"} use the TDS from your payslips (marked “payslip”). The remaining months are estimated on top of that.
        </li>
      )}
      <li>
        Each month, payroll projects the year as “salary paid so far + this month's salary for the months left”, works out the tax, and spreads what's still unpaid over
        the remaining months. So TDS steps up after a pay rise or role change and catches up in the following months.
      </li>
      <li>Tax on the bonus ({inr(fy.bonusTax)}) is the extra tax the bonus adds on top of your salary, so it's charged at your top slab.</li>
    </ul>
  )
}

export function MonthlyTab({ api, model }: { api: InputsApi; model: Model }) {
  const now = currentMonthIndex(api.inputs)
  const [fyIdx, setFyIdx] = React.useState(now !== null && now >= 12 ? 1 : 0)
  const [editing, setEditing] = React.useState(false)
  const fy = model.fy[fyIdx]
  const setActual = (i: number, v: number | null) => {
    const next: typeof api.inputs.tdsActuals = [[...api.inputs.tdsActuals[0]], [...api.inputs.tdsActuals[1]]]
    next[fyIdx][i] = v
    api.set("tdsActuals", next)
  }
  const clearActuals = () => {
    const next: typeof api.inputs.tdsActuals = [[...api.inputs.tdsActuals[0]], [...api.inputs.tdsActuals[1]]]
    next[fyIdx] = Array(12).fill(null)
    api.set("tdsActuals", next)
  }
  const total = (f: (r: FyResult["months"][number]) => number) => fy.months.reduce((a, r) => a + f(r), 0)
  const balance = Math.round(fy.balanceAtFiling)

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Month-by-month payslips</CardTitle>
          <CardDescription>Every month of the financial year: pay changes, the hike and the bonus month. Employer NPS goes into your NPS account and is not included in gross or net pay.</CardDescription>
          <CardAction>
            <FySwitcher model={model} value={fyIdx} onChange={setFyIdx} />
          </CardAction>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="rounded-lg border border-dashed px-3 py-2">
            <SwitchField
              id="share-plan"
              label="employee share program"
              checked={api.inputs.sharePlanEnabled}
              onChange={(enabled) => api.set("sharePlanEnabled", enabled)}
              hint={`${inr(SHARE_PLAN.monthlyContribution)} per month from Jan to Nov 2027, after tax. Shares are expected in your demat account in ${SHARE_PLAN.credit}; their value is not modelled.`}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-dashed px-3 py-2">
            <div className="min-w-64 flex-1">
              <SwitchField
                id="edit-tds"
                label={<span className="flex items-center gap-1.5"><PencilLineIcon className="size-3.5" /> Enter TDS from your payslips</span>}
                checked={editing}
                onChange={setEditing}
                hint={
                  fy.actualTdsMonths > 0
                    ? `${fy.actualTdsMonths} month${fy.actualTdsMonths === 1 ? "" : "s"} from payslips · the rest estimated`
                    : "Type the total TDS on each payslip you've received; leave the rest empty"
                }
              />
            </div>
            {fy.actualTdsMonths > 0 && (
              <Button variant="ghost" size="sm" onClick={clearActuals}>
                Clear payslip TDS
              </Button>
            )}
          </div>
          <Table className="min-w-[860px] text-[13px]">
            <TableHeader>
              <TableRow>
                <TableHead>Month</TableHead>
                <TableHead className="text-right">Base</TableHead>
                <TableHead className="text-right">HRA</TableHead>
                <TableHead className="text-right">Bonus</TableHead>
                <TableHead className="text-right">Gross</TableHead>
                <TableHead className="text-right">Employer NPS</TableHead>
                <TableHead className="text-right">EPF</TableHead>
                <TableHead className="text-right">Prof. tax</TableHead>
                <TableHead className="text-right">Shares</TableHead>
                <TableHead className="text-right">TDS</TableHead>
                <TableHead className="text-right">Net in-hand</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {fy.months.map((m) => (
                <TableRow
                  key={m.index}
                  className={cn(
                    m.isBonusMonth && "bg-bonus/5",
                    (m.isHikeMonth || m.payChange) && "border-t-2 border-t-positive/40",
                    now === fyIdx * 12 + m.index && "bg-primary/5"
                  )}
                >
                  <TableCell>
                    <span className="flex flex-wrap items-center gap-1.5">
                      {m.label}
                      {now === fyIdx * 12 + m.index && <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">Now</Badge>}
                      {m.payChange && <Badge variant="outline" className="h-4 max-w-32 truncate px-1.5 text-[10px] text-positive">{m.payChange}</Badge>}
                      {m.isHikeMonth && <Badge variant="outline" className="h-4 px-1.5 text-[10px] text-positive">Hike</Badge>}
                      {m.isBonusMonth && <Badge variant="outline" className="h-4 px-1.5 text-[10px] text-bonus">Bonus</Badge>}
                    </span>
                  </TableCell>
                  <TableCell className="text-right"><Amount value={m.base} /></TableCell>
                  <TableCell className="text-right"><Amount value={m.hra} /></TableCell>
                  <TableCell className="text-right"><Amount value={m.bonus} tone="bonus" /></TableCell>
                  <TableCell className="text-right font-medium"><Amount value={m.gross} /></TableCell>
                  <TableCell className="text-right"><Amount value={m.employerNps} /></TableCell>
                  <TableCell className="text-right"><Amount value={m.employeePf} negate tone="deduction" /></TableCell>
                  <TableCell className="text-right"><Amount value={m.professionalTax} negate tone="deduction" /></TableCell>
                  <TableCell className="text-right"><Amount value={m.shareContribution} negate tone="deduction" /></TableCell>
                  <TableCell className="text-right">
                    {editing ? (
                      <NumberInput
                        aria-label={`Payslip TDS for ${m.label}`}
                        unit="inr"
                        nullable
                        placeholder={Math.round(m.tdsEstimate).toLocaleString("en-IN")}
                        value={api.inputs.tdsActuals[fyIdx][m.index]}
                        onChange={(v) => setActual(m.index, v)}
                        className="ml-auto h-7 w-32"
                      />
                    ) : (
                      <>
                        <Amount value={m.salaryTds + m.bonusTds} negate tone="tax" />
                        {m.tdsActual && <div className="text-[11px] text-muted-foreground">payslip</div>}
                        {!m.tdsActual && m.bonusTds > 0.5 && <div className="text-[11px] text-muted-foreground">incl. {inr(m.bonusTds)} on bonus</div>}
                      </>
                    )}
                  </TableCell>
                  <TableCell className="text-right font-semibold"><Amount value={m.net} tone="positive" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
            <TableFooter className="border-t-2 border-t-foreground/30">
              <TableRow>
                <TableCell className="font-semibold">Total {fy.shortLabel}</TableCell>
                <TableCell className="text-right"><Amount value={total((r) => r.base)} /></TableCell>
                <TableCell className="text-right"><Amount value={total((r) => r.hra)} /></TableCell>
                <TableCell className="text-right"><Amount value={total((r) => r.bonus)} tone="bonus" /></TableCell>
                <TableCell className="text-right"><Amount value={total((r) => r.gross)} /></TableCell>
                <TableCell className="text-right"><Amount value={fy.employerNps} /></TableCell>
                <TableCell className="text-right"><Amount value={fy.employeePf} negate tone="deduction" /></TableCell>
                <TableCell className="text-right"><Amount value={fy.professionalTax} negate tone="deduction" /></TableCell>
                <TableCell className="text-right"><Amount value={fy.shareContribution} negate tone="deduction" /></TableCell>
                <TableCell className="text-right"><Amount value={fy.totalTds} negate tone="tax" /></TableCell>
                <TableCell className="text-right font-semibold"><Amount value={fy.netFromPayroll} tone="positive" /></TableCell>
              </TableRow>
            </TableFooter>
          </Table>
        </CardContent>
      </Card>

      {balance !== 0 && (
        <Alert>
          <InfoIcon />
          <AlertTitle>{balance > 0 ? `About ${inr(balance)} more tax due when you file your return` : `About ${inr(-balance)} refund when you file your return`}</AlertTitle>
          <AlertDescription>
            Payroll TDS for {fy.label} adds up to {inr(fy.totalTds)} but the tax on your income is {inr(fy.taxTotal)}.
            {balance < 0 && " This usually means more TDS was deducted before the hike than the full-year tax on your salary."}
          </AlertDescription>
        </Alert>
      )}

      <Card size="sm">
        <CardHeader>
          <CardTitle className="text-sm">How TDS is spread across {fy.label}</CardTitle>
        </CardHeader>
        <CardContent>
          <TdsExplainer fy={fy} />
        </CardContent>
      </Card>
    </div>
  )
}
