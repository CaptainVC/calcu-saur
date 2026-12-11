import { cn } from "cn"

import { Amount } from "@/components/amount"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { inr, pct, pctSigned } from "@/lib/format"
import { MONTH_LONG, type Model } from "@/lib/payroll"
import type { Inputs } from "@/lib/types"

type Row = {
  label: string
  a: number
  b: number
  paid?: string
  kind?: "total" | "grand" | "sub"
  tone?: "bonus" | "positive"
}

export function ComparisonTable({
  heads,
  rows,
  showPaid,
}: {
  heads: [string, string]
  rows: Row[]
  showPaid?: boolean
}) {
  return (
    <div className="overflow-x-auto">
      <Table className="min-w-[640px]">
        <TableHeader>
          <TableRow>
            <TableHead>Component</TableHead>
            {showPaid && <TableHead>How it reaches you</TableHead>}
            <TableHead className="text-right">{heads[0]}</TableHead>
            <TableHead className="text-right">{heads[1]}</TableHead>
            <TableHead className="text-right">Change</TableHead>
            <TableHead className="text-right">%</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((r) => {
            const change = r.b - r.a
            const ratio = r.a !== 0 ? r.b / r.a - 1 : NaN
            return (
              <TableRow
                key={r.label}
                className={cn(
                  r.kind === "total" && "border-t-2 font-medium",
                  r.kind === "grand" && "border-t-2 bg-muted/40 font-semibold"
                )}
              >
                <TableCell className={cn(r.kind === "sub" && "pl-4 text-muted-foreground")}>{r.label}</TableCell>
                {showPaid && <TableCell className="text-xs text-muted-foreground">{r.paid}</TableCell>}
                <TableCell className="text-right"><Amount value={r.a} tone={r.tone} /></TableCell>
                <TableCell className="text-right"><Amount value={r.b} tone={r.tone} /></TableCell>
                <TableCell className="text-right">
                  <Amount value={change} signed tone={change > 0 ? "positive" : change < 0 ? "deduction" : "muted"} />
                </TableCell>
                <TableCell className="text-right text-xs text-muted-foreground tabular-nums">{Number.isFinite(ratio) ? pctSigned(ratio) : ""}</TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}

export function CtcTab({ inputs, model }: { inputs: Inputs; model: Model }) {
  const [a, b] = model.ctc
  const bonusMonth = MONTH_LONG[inputs.bonusMonth - 1]
  const rows: Row[] = [
    { label: "Base pay", a: a.base, b: b.base, paid: "Monthly salary" },
    { label: "HRA", a: a.hra, b: b.hra, paid: "Monthly salary" },
    { label: "Employer NPS", a: a.employerNps, b: b.employerNps, paid: "Your NPS account" },
    { label: "Performance bonus (expected)", a: a.bonus, b: b.bonus, paid: `Once, the following ${bonusMonth}`, tone: "bonus" },
    { label: "Gross salary", a: a.gross, b: b.gross, kind: "total" },
    { label: "Employer EPF", a: a.employerPf, b: b.employerPf, paid: "Your PF account" },
    { label: "Gratuity", a: a.gratuity, b: b.gratuity, paid: "On leaving, after 5 years" },
    { label: "CTC with expected bonus", a: a.ctc, b: b.ctc, kind: "grand" },
    { label: "Target bonus (score 1 × rating 1)", a: a.targetBonus, b: b.targetBonus, kind: "sub" },
    { label: "CTC with target bonus", a: a.ctcAtTarget, b: b.ctcAtTarget, kind: "sub" },
  ]
  const cash = (c: typeof a) => c.base + c.hra
  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>CTC by year</CardTitle>
          <CardDescription>
            {a.label} vs {b.label} (after the +{inputs.y1.hikePct}% hike), each annualised at the pay structure in force at the end of that CTC year. The bonus is the expected payout. Only base + HRA arrive as monthly salary; the rest is bonus or goes into retirement accounts.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ComparisonTable heads={[a.label, b.label]} rows={rows} showPaid />
        </CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-3">
        {[a, b].map((c) => (
          <Card key={c.label} size="sm">
            <CardHeader>
              <CardDescription>{c.label} · fixed monthly cash</CardDescription>
              <CardTitle className="text-xl tabular-nums group-data-[size=sm]/card:text-xl">{inr(cash(c) / 12)}</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Base + HRA ÷ 12 — before EPF, professional tax and TDS.
            </CardContent>
          </Card>
        ))}
        <Card size="sm">
          <CardHeader>
            <CardDescription>Share of CTC paid as monthly cash</CardDescription>
            <CardTitle className="text-xl tabular-nums group-data-[size=sm]/card:text-xl">{b.ctc > 0 ? pct(cash(b) / b.ctc) : "—"}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            In {b.label}; the bonus adds another {b.ctc > 0 ? pct(b.bonus / b.ctc) : "—"}.
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
