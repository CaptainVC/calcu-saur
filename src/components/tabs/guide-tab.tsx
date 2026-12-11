import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { inr } from "@/lib/format"
import { currentPeriod, fyMonth, type Model, sortedPeriods, timelineLabels } from "@/lib/payroll"
import type { Inputs } from "@/lib/types"

export function GuideTab({ inputs, model }: { inputs: Inputs; model: Model }) {
  const t = timelineLabels(inputs)
  const k = model.fy[0].monthsBeforeHike
  const periods = sortedPeriods(inputs)
  return (
    <Card>
      <CardHeader>
        <CardTitle>How this works</CardTitle>
        <CardDescription>What each number means and the assumptions behind it. Examples use your current inputs.</CardDescription>
      </CardHeader>
      <CardContent>
        <Accordion multiple defaultValue={["years"]} className="max-w-3xl [&_p]:leading-relaxed [&_li]:leading-relaxed">
          <AccordionItem value="years">
            <AccordionTrigger>CTC years vs financial years</AccordionTrigger>
            <AccordionContent className="text-muted-foreground">
              <p>
                Your CTC year runs {t.ctcMonths}: {t.ctc1} is {t.ctc1Span}. Income tax runs April to March: {t.fy1} is Apr {inputs.startYear} – Mar {inputs.startYear + 1}.
              </p>
              <p>
                So {t.fy1} has {k} month{k === 1 ? "" : "s"} at the {t.ctc1} pay, {12 - k} at the hiked {t.ctc2} base, and the {t.ctc1} bonus paid in {t.bonus1Paid}. The bonus is earned in one CTC year but taxed in the financial year it is paid.
              </p>
              <p>
                Within {t.fy1} the <span className="text-foreground">Pay timeline</span> tab sets what was actually paid each month
                {periods.length > 1 ? <> ({periods.map((p) => `${fyMonth(inputs.startYear, p.fromMonth).label}: ${p.label || "pay change"}`).join(", ")})</> : null}. The latest structure carries into later years with the hikes on top. Nothing before April {inputs.startYear} is tracked.
              </p>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="bonus">
            <AccordionTrigger>How the bonus is calculated</AccordionTrigger>
            <AccordionContent className="text-muted-foreground">
              <p>Bonus = target bonus (base × target bonus %) × company performance score × your rating factor.</p>
              <p>
                By default the bonus is worked out on your <span className="text-foreground">pre-hike base</span>, the base at the end of the CTC year
                ({inr(model.bonusDetails[0].effectiveBase)} for {t.ctc1}). The {t.bonus1Paid} payslip itself already pays salary on the hiked base. If your company
                pro-rates across pay changes instead, switch the basis to “Pro-rated”: each month of the CTC year then counts at the base in force that month,
                and months before April {inputs.startYear} count at your first structure.
              </p>
              <p>
                For {t.ctc1}: target {inr(model.bonusDetails[0].target)} × {inputs.y1.companyScore} × {inputs.y1.ratingFactor} = {inr(model.bonuses[0])}.
              </p>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="tax">
            <AccordionTrigger>How income tax is calculated (new regime)</AccordionTrigger>
            <AccordionContent className="text-muted-foreground">
              <ol className="list-decimal space-y-1 pl-5">
                <li>Gross income = base + HRA + employer NPS + bonus (+ any employer EPF + NPS above {inr(inputs.tax.retirementPerqLimit)}).</li>
                <li>Less the standard deduction ({inr(inputs.tax.standardDeduction)}) and employer NPS under 80CCD(2), capped at {inputs.tax.npsDeductionCapPct}% of base.</li>
                <li>Slab tax on what's left, then the 87A rebate (up to {inr(inputs.tax.rebateMax)} for income up to {inr(inputs.tax.rebateIncomeLimit)}, with marginal relief just above it).</li>
                <li>Surcharge above ₹50 L (with marginal relief), then {inputs.tax.cessPct}% cess on the total.</li>
              </ol>
              <p className="mt-3">
                HRA is fully taxable and there is no 80C deduction in the new regime, so employee EPF, professional tax and share contributions reduce take-home but not taxable income. Employer EPF and gratuity are part of CTC but are not taxed here.
              </p>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="tds">
            <AccordionTrigger>How monthly TDS is modelled</AccordionTrigger>
            <AccordionContent className="text-muted-foreground">
              <ul className="list-disc space-y-1 pl-5">
                <li>Before the hike, payroll deducts the same TDS each month. In {t.fy1} you can enter the actual total from your payslips. Otherwise it's estimated as the full-year tax on the old salary ÷ 12.</li>
                <li>After the hike, payroll recalculates the salary tax for the year and spreads what's still owed over the remaining months. That's why March can look different from April.</li>
                <li>The bonus adds tax at your top slab. That extra tax is deducted in the bonus month, or spread to March if you choose that under Payroll & timeline.</li>
                <li>If total TDS doesn't match the actual tax, the Monthly tab shows the expected refund or tax due when you file.</li>
              </ul>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="retirement">
            <AccordionTrigger>How EPF and NPS build up</AccordionTrigger>
            <AccordionContent className="text-muted-foreground">
              <ul className="list-disc space-y-1 pl-5">
                <li>EPF gets {inputs.employeePfPct}% of base from you and {inputs.employerPfPct}% from your employer every month{inputs.retirement.epsEnabled ? ", less ₹1,250 that goes to the EPS pension" : ""}.</li>
                <li>EPF interest ({inputs.retirement.epfRatePct}%) is worked out on each month's opening balance and credited once a year in March, as EPFO does.</li>
                <li>NPS gets {currentPeriod(inputs).employerNpsPct}% of base from your employer and grows at the assumed {inputs.retirement.npsReturnPct}% a year, compounded monthly.</li>
                <li>The long-term projection repeats the same rules with a {inputs.retirement.futureHikePct}% hike each year after {t.ctc2}.</li>
              </ul>
            </AccordionContent>
          </AccordionItem>
          <AccordionItem value="limits">
            <AccordionTrigger>Assumptions & limits</AccordionTrigger>
            <AccordionContent className="text-muted-foreground">
              <ul className="list-disc space-y-1 pl-5">
                <li>New tax regime only. No other income (interest, capital gains, rent) and no other deductions.</li>
                <li>EPF is a flat % of base (no ₹15,000 wage ceiling). Gratuity is shown as a CTC line, not a payout.</li>
                <li>The employee share program deducts ₹10,000 after tax each month from Jan to Nov 2027. Shares are expected in the demat account in Jan 2028; share value and any tax on allocation or sale are not modelled.</li>
                <li>Employers differ in how they project TDS. Treat monthly TDS as a close estimate. The annual tax is the number to rely on.</li>
                <li>Everything stays in this browser (localStorage). Nothing is sent anywhere.</li>
                <li>This is a planning tool, not tax advice.</li>
              </ul>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </CardContent>
    </Card>
  )
}
