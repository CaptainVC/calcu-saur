# Salary, Bonus & Tax Planner (India · new tax regime)

Live at **https://captainvc.github.io/calcu-saur/** (shows example numbers; your inputs stay in your browser). You can also build a single
self-contained `salary-calculator.html` that works offline from disk (see below).

It models two financial years of pay where the **CTC year (Feb–Jan)** and the
**tax year (Apr–Mar)** don't line up: the hike lands in February, and the bonus
for one CTC year is paid (and taxed) in the next February.

## What's in it

| Tab | What it answers |
| --- | --- |
| Overview | 24-month chart of where pay goes, both bonus-month payslips, and a CTC-year vs FY timeline |
| Pay timeline | Your pay changes in the first FY as connected, editable cards, plus a colour-coded Apr–Mar band and the hikes that follow |
| Monthly | Every payslip for each FY: base, HRA, bonus, employer NPS, EPF, PT, share contributions, TDS, net. Employer NPS goes to your NPS account and is excluded from gross and net pay. Pay changes are marked, actual TDS can be entered, and any refund or tax due at filing is shown |
| CTC | CTC 2026 vs 2027 by component, and how each part reaches you |
| EPF & NPS | Monthly contributions, running balances with EPF interest and NPS returns, and a 2–40 year projection |
| Tax | FY vs FY tax build-up, plus the slab-by-slab working and your real marginal rate |
| Scenarios | Hike × rating × company score grid |
| Tax rules | Editable slabs, surcharge, rebate, standard deduction, NPS cap, ₹7.5 L perquisite limit |
| How it works | Formulas and assumptions, using your own numbers |

### Matching your real pay

- **Pay timeline** tab: one card per pay change in the first FY (base, HRA %, employer NPS %, target bonus %, from a given month), linked by arrows that show what changed.
  The last card carries into later years with the hikes on top. Nothing before April of the first FY is tracked.
- **Payslip TDS** (Monthly tab → *Enter TDS from your payslips*): type the actual TDS for months you've been paid. The remaining months
  are re-estimated the way payroll does it: the year's projected tax, less TDS so far, spread over the months left.
- **Employee share program** (Monthly tab): enabled by default, this deducts ₹10,000 from after-tax pay each month from January through November 2027. Expected demat credit is January 2028; share value and any tax on allocation or sale are not modelled. The switch can exclude the program for comparison.
- **Bonus basis** per CTC year: the pre-hike base at the end of the CTC year (default), pro-rated across pay changes, or a custom base.
- **EPF savings** assume the full employer EPF contribution goes into EPF; diversion to EPS is not modelled. Previously saved EPS settings are ignored.
- The *this month* card and the "Now" markers follow today's date.

Inputs auto-save to `localStorage`. Saved inputs from the old v1 page are imported on first open.
Input sections start collapsed on all screen sizes; expand any section to edit its values.

## Development

Built with Vite, React 19, Tailwind v4 and shadcn/ui (`ui-sdk` base, Nova preset).

```bash
npm install
npm run dev        # live dev server
npm test           # engine tests, incl. 500-case parity check against a port of the v1 engine (always run on the example data)
npm run build      # type-check, build, write salary-calculator.html (gitignored)
```

### Using your own numbers

Defaults come from `src/data/salary-data.json`, which is **gitignored** so your pay details never reach the repo.
Without it, the app falls back to the committed `src/data/salary-data.example.json` (this is what GitHub Pages serves).

```bash
cp src/data/salary-data.example.json src/data/salary-data.json   # then edit your values
npm run dev          # or npm run build for a double-clickable salary-calculator.html
```

`salary-calculator.html` embeds your data, so don't publish it. Deployment happens only through GitHub Actions, which never sees the local file.

- `src/lib/`: pure calculation engine (`tax.ts`, `payroll.ts`, `retirement.ts`, `scenarios.ts`, `storage.ts`)
- `src/components/`: UI (`inputs-panel.tsx`, `summary.tsx`, `tabs/*`)
