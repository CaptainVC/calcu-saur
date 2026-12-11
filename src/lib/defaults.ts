import data from "@data/salary-data.json"
import type { Inputs, PayPeriod, SurchargeBand, TaxRules, TaxSlab } from "./types"

/**
 * All default and personal values live in src/data/salary-data.json (gitignored, local only).
 * Without it the build falls back to src/data/salary-data.example.json; see vite.config.ts.
 */
const salaryData = data as unknown as Inputs

export const DEFAULT_TAX_RULES: TaxRules = salaryData.tax

export const DEFAULT_SLABS: TaxSlab[] = DEFAULT_TAX_RULES.slabs

export const DEFAULT_SURCHARGE: SurchargeBand[] = DEFAULT_TAX_RULES.surcharge

export const DEFAULT_PAY_PERIODS: PayPeriod[] = salaryData.payPeriods

export const emptyTdsActuals = (): [(number | null)[], (number | null)[]] => [
  Array<number | null>(12).fill(null),
  Array<number | null>(12).fill(null),
]

export const DEFAULT_INPUTS: Inputs = salaryData
