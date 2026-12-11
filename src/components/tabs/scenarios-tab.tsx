import * as React from "react"
import { cn } from "cn"

import { Amount } from "@/components/amount"
import { SwitchField } from "@/components/fields"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { InputsApi } from "@/hooks/use-inputs"
import { parseNumberList, runScenarios } from "@/lib/scenarios"
import { timelineLabels } from "@/lib/payroll"
import type { ScenarioInputs } from "@/lib/types"

function ListInput({
  id,
  label,
  value,
  onChange,
  suffix,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
  suffix: string
}) {
  const count = parseNumberList(value).length
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-[13px] font-normal">
        {label}
      </Label>
      <Input id={id} value={value} onValueChange={onChange} placeholder="e.g. 8, 10, 12" className="tabular-nums" />
      <p className="text-xs text-muted-foreground">
        {count === 0 ? "Empty — uses your current input" : `${count} value${count === 1 ? "" : "s"} ${suffix}`}
      </p>
    </div>
  )
}

export function ScenariosTab({ api }: { api: InputsApi }) {
  const { inputs, setScenarios } = api
  const t = timelineLabels(inputs)
  const s = inputs.scenarios
  const { rows, truncated } = React.useMemo(() => runScenarios(inputs), [inputs])
  const set = <K extends keyof ScenarioInputs>(k: K) => (v: ScenarioInputs[K]) => setScenarios({ [k]: v })
  const best = Math.max(...rows.map((r) => r.takeHome1 + r.takeHome2))
  const showScore = new Set(rows.map((r) => r.companyScore)).size > 1

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>What-if scenarios</CardTitle>
          <CardDescription>
            Every combination of the {t.hike1From} hike, your {t.ctc1} rating and the company score. Everything else comes from your inputs.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-4 md:grid-cols-3">
            <ListInput id="scn-hikes" label={`Hike % from ${t.hike1From}`} value={s.hikes} onChange={set("hikes")} suffix="(%)" />
            <ListInput id="scn-ratings" label={`Rating factor · ${t.ctc1}`} value={s.ratings} onChange={set("ratings")} suffix="(×)" />
            <ListInput id="scn-scores" label={`Company score · ${t.ctc1}`} value={s.companyScores} onChange={set("companyScores")} suffix="(×)" />
          </div>
          <div className="max-w-md">
            <SwitchField
              id="scn-next"
              label={`Use the same rating & score for ${t.ctc2}`}
              checked={s.applyToNextYear}
              onChange={set("applyToNextYear")}
              hint={s.applyToNextYear ? `${t.ctc2} bonus follows each row` : `${t.ctc2} bonus uses your inputs (${inputs.y2.ratingFactor}× rating, ${inputs.y2.companyScore}× score)`}
            />
          </div>
        </CardContent>
      </Card>

      {truncated && (
        <Alert>
          <AlertDescription>Showing the first 200 combinations. Trim the lists to see the rest.</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent>
          <Table className="min-w-[820px] text-[13px]">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead colSpan={showScore ? 3 : 2} />
                <TableHead colSpan={2} className="text-center text-xs text-muted-foreground">{t.ctc1} bonus</TableHead>
                <TableHead colSpan={2} className="border-l text-center text-xs text-muted-foreground">CTC</TableHead>
                <TableHead colSpan={2} className="border-l text-center text-xs text-muted-foreground">Income tax</TableHead>
                <TableHead colSpan={2} className="border-l text-center text-xs text-muted-foreground">Take-home for the year</TableHead>
              </TableRow>
              <TableRow>
                <TableHead>Hike</TableHead>
                <TableHead className="text-right">Rating</TableHead>
                {showScore && <TableHead className="text-right">Score</TableHead>}
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">In-hand {t.bonus1Paid}</TableHead>
                <TableHead className="border-l text-right">{inputs.startYear}</TableHead>
                <TableHead className="text-right">{inputs.startYear + 1}</TableHead>
                <TableHead className="border-l text-right">{t.fy1Short}</TableHead>
                <TableHead className="text-right">{t.fy2Short}</TableHead>
                <TableHead className="border-l text-right">{t.fy1Short}</TableHead>
                <TableHead className="text-right">{t.fy2Short}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.key} className={cn(r.isCurrent && "bg-primary/5")}>
                  <TableCell className="tabular-nums">
                    <span className="flex items-center gap-1.5">
                      {r.hikePct}%
                      {r.isCurrent && <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">Current</Badge>}
                      {rows.length > 1 && r.takeHome1 + r.takeHome2 === best && <Badge variant="outline" className="h-4 px-1.5 text-[10px] text-positive">Best</Badge>}
                    </span>
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{r.ratingFactor}×</TableCell>
                  {showScore && <TableCell className="text-right tabular-nums">{r.companyScore}×</TableCell>}
                  <TableCell className="text-right"><Amount value={r.bonus1} tone="bonus" /></TableCell>
                  <TableCell className="text-right font-medium"><Amount value={r.bonusMonthNet} tone="positive" /></TableCell>
                  <TableCell className="border-l text-right"><Amount value={r.ctc1} /></TableCell>
                  <TableCell className="text-right"><Amount value={r.ctc2} /></TableCell>
                  <TableCell className="border-l text-right"><Amount value={r.tax1} tone="tax" /></TableCell>
                  <TableCell className="text-right"><Amount value={r.tax2} tone="tax" /></TableCell>
                  <TableCell className="border-l text-right"><Amount value={r.takeHome1} /></TableCell>
                  <TableCell className="text-right"><Amount value={r.takeHome2} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {!showScore && (
            <p className="mt-3 text-xs text-muted-foreground">
              All rows use a company score of {rows[0]?.companyScore ?? inputs.y1.companyScore}×. Add more values above to compare scores.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
