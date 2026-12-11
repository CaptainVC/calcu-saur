import { DEFAULT_INPUTS, DEFAULT_PAY_PERIODS, DEFAULT_SLABS, emptyTdsActuals } from "./defaults"
import type { BonusBasis, Inputs, PayoutMonth, PayPeriod, TaxSlab } from "./types"

export const STORAGE_KEY = "salaryCalc.v4"
/** v3 saved the pro-rated bonus basis as a default rather than a choice; it's reset on upgrade. */
const PREVIOUS_KEY = "salaryCalc.v3"
const LEGACY_KEY = "salaryCalc.v2"

type Json = Record<string, unknown>

const isObj = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v)
const num = (v: unknown, fallback: number) => {
  const n = typeof v === "string" ? Number.parseFloat(v) : v
  return typeof n === "number" && Number.isFinite(n) ? n : fallback
}
const nullableNum = (v: unknown, fallback: number | null) => {
  if (v === null || v === "") return null
  return v === undefined ? fallback : num(v, fallback ?? 0)
}
const month = (v: unknown, fallback: PayoutMonth): PayoutMonth =>
  v === 1 || v === 2 || v === 3 ? v : fallback

/** v3 kept one flat structure; these were its defaults, i.e. the structure was never customised. */
const V3_DEFAULT_STRUCTURE = { base: 900000, hraPct: 74, employerNpsPct: 14, targetBonusPct: 33 }

function sanitisePeriods(raw: Json): PayPeriod[] {
  if (Array.isArray(raw.payPeriods)) {
    const periods = (raw.payPeriods as unknown[]).filter(isObj).map((p, i) => ({
      fromMonth: Math.min(11, Math.max(0, Math.round(num(p.fromMonth, i)))),
      label: typeof p.label === "string" ? p.label : "",
      base: num(p.base, 0),
      hraPct: num(p.hraPct, 0),
      employerNpsPct: num(p.employerNpsPct, 0),
      targetBonusPct: num(p.targetBonusPct, 0),
    }))
    return periods.length ? periods : DEFAULT_PAY_PERIODS
  }
  if (raw.base === undefined) return DEFAULT_PAY_PERIODS
  const flat = {
    base: num(raw.base, V3_DEFAULT_STRUCTURE.base),
    hraPct: num(raw.hraPct, V3_DEFAULT_STRUCTURE.hraPct),
    employerNpsPct: num(raw.employerNpsPct, V3_DEFAULT_STRUCTURE.employerNpsPct),
    targetBonusPct: num(raw.targetBonusPct, V3_DEFAULT_STRUCTURE.targetBonusPct),
  }
  const untouched = (Object.keys(flat) as (keyof typeof flat)[]).every((key) => flat[key] === V3_DEFAULT_STRUCTURE[key])
  return untouched ? DEFAULT_PAY_PERIODS : [{ fromMonth: 0, label: "Salary", ...flat }]
}

function sanitiseTdsActuals(raw: unknown): Inputs["tdsActuals"] {
  const out = emptyTdsActuals()
  if (!Array.isArray(raw)) return out
  for (const fy of [0, 1] as const) {
    const months = raw[fy]
    if (!Array.isArray(months)) continue
    for (let i = 0; i < 12; i++) out[fy][i] = nullableNum(months[i], null)
  }
  return out
}

const BASES: BonusBasis[] = ["prorated", "yearEnd", "custom"]

/** Merge anything persisted onto the defaults, dropping unknown or malformed values. */
export function sanitise(raw: unknown): Inputs {
  const d = DEFAULT_INPUTS
  if (!isObj(raw)) return d
  const y = (src: unknown, def: Inputs["y1"]) => {
    const o = isObj(src) ? src : {}
    const bonusBase = nullableNum(o.bonusBase, def.bonusBase)
    const basis: BonusBasis = BASES.includes(o.bonusBasis as BonusBasis)
      ? (o.bonusBasis as BonusBasis)
      : bonusBase !== null
        ? "custom"
        : def.bonusBasis
    return {
      bonusBasis: basis,
      bonusBase,
      companyScore: num(o.companyScore, def.companyScore),
      ratingFactor: num(o.ratingFactor, def.ratingFactor),
      hikePct: num(o.hikePct, def.hikePct),
    }
  }
  const t = isObj(raw.tax) ? raw.tax : {}
  const sc = isObj(raw.scenarios) ? raw.scenarios : {}
  const rt = isObj(raw.retirement) ? raw.retirement : {}
  const dr = d.retirement
  const slabs = Array.isArray(t.slabs)
    ? (t.slabs as unknown[]).filter(isObj).map((s) => ({ upTo: s.upTo === null ? null : num(s.upTo, 0), rate: num(s.rate, 0) }))
    : d.tax.slabs
  const surcharge = Array.isArray(t.surcharge)
    ? (t.surcharge as unknown[]).filter(isObj).map((s) => ({ above: num(s.above, 0), rate: num(s.rate, 0) }))
    : d.tax.surcharge

  return {
    startYear: Math.round(num(raw.startYear, d.startYear)),
    payPeriods: sanitisePeriods(raw),
    employerPfPct: num(raw.employerPfPct, d.employerPfPct),
    employeePfPct: num(raw.employeePfPct, d.employeePfPct),
    gratuityPct: num(raw.gratuityPct, d.gratuityPct),
    ptMonthly: num(raw.ptMonthly, d.ptMonthly),
    ptFebruary: num(raw.ptFebruary, d.ptFebruary),
    hikeMonth: month(raw.hikeMonth, d.hikeMonth),
    bonusMonth: month(raw.bonusMonth, d.bonusMonth),
    bonusTdsMode: raw.bonusTdsMode === "spread" ? "spread" : "single",
    sharePlanEnabled: typeof raw.sharePlanEnabled === "boolean" ? raw.sharePlanEnabled : d.sharePlanEnabled,
    tdsActuals: sanitiseTdsActuals(raw.tdsActuals),
    y1: y(raw.y1, d.y1),
    y2: y(raw.y2, d.y2),
    tax: {
      standardDeduction: num(t.standardDeduction, d.tax.standardDeduction),
      cessPct: num(t.cessPct, d.tax.cessPct),
      rebateIncomeLimit: num(t.rebateIncomeLimit, d.tax.rebateIncomeLimit),
      rebateMax: num(t.rebateMax, d.tax.rebateMax),
      npsDeductionCapPct: num(t.npsDeductionCapPct, d.tax.npsDeductionCapPct),
      retirementPerqLimit: num(t.retirementPerqLimit, d.tax.retirementPerqLimit),
      slabs: slabs.length ? slabs : d.tax.slabs,
      surcharge,
    },
    scenarios: {
      hikes: typeof sc.hikes === "string" ? sc.hikes : d.scenarios.hikes,
      ratings: typeof sc.ratings === "string" ? sc.ratings : d.scenarios.ratings,
      companyScores: typeof sc.companyScores === "string" ? sc.companyScores : d.scenarios.companyScores,
      applyToNextYear: typeof sc.applyToNextYear === "boolean" ? sc.applyToNextYear : d.scenarios.applyToNextYear,
    },
    retirement: {
      epfOpening: num(rt.epfOpening, dr.epfOpening),
      npsOpening: num(rt.npsOpening, dr.npsOpening),
      epfRatePct: num(rt.epfRatePct, dr.epfRatePct),
      npsReturnPct: num(rt.npsReturnPct, dr.npsReturnPct),
      epsEnabled: typeof rt.epsEnabled === "boolean" ? rt.epsEnabled : dr.epsEnabled,
      futureHikePct: num(rt.futureHikePct, dr.futureHikePct),
      projectionYears: Math.min(40, Math.max(2, Math.round(num(rt.projectionYears, dr.projectionYears)))),
    },
  }
}

/** Convert the single-file v1 calculator's saved state (`salaryCalc.v2`). */
export function migrateLegacy(raw: unknown): Inputs | null {
  if (!isObj(raw) || !isObj(raw.fields)) return null
  const f = raw.fields
  const d = DEFAULT_INPUTS
  const base = num(f.base, V3_DEFAULT_STRUCTURE.base)
  const monthsOld = num(f.monthsOld, 10)
  const hikeMonth: PayoutMonth = monthsOld === 9 ? 1 : monthsOld === 11 ? 3 : 2
  const bonusBase1 = nullableNum(f.bonusBase1, null)
  const slabs: TaxSlab[] = Array.isArray(raw.slabs)
    ? (raw.slabs as unknown[])
        .filter((s): s is unknown[] => Array.isArray(s))
        .map(([l, r]) => ({ upTo: l === null ? null : num(l, 0), rate: num(r, 0) }))
    : DEFAULT_SLABS

  return sanitise({
    ...d,
    payPeriods: undefined,
    base,
    hraPct: num(f.hraPct, V3_DEFAULT_STRUCTURE.hraPct),
    employerNpsPct: num(f.npsPct, V3_DEFAULT_STRUCTURE.employerNpsPct),
    employerPfPct: num(f.erPfPct, d.employerPfPct),
    employeePfPct: num(f.eePfPct, d.employeePfPct),
    gratuityPct: num(f.gratPct, d.gratuityPct),
    targetBonusPct: num(f.bonusPct, V3_DEFAULT_STRUCTURE.targetBonusPct),
    ptMonthly: num(f.pt, d.ptMonthly),
    ptFebruary: num(f.ptFeb, d.ptFebruary),
    hikeMonth,
    bonusTdsMode: f.bonusTaxMode === "split" ? "spread" : "single",
    y1: {
      bonusBasis: bonusBase1 === null || bonusBase1 === base ? "yearEnd" : "custom",
      bonusBase: bonusBase1 === base ? null : bonusBase1,
      companyScore: num(f.cps1, d.y1.companyScore),
      ratingFactor: num(f.prf1, d.y1.ratingFactor),
      hikePct: num(f.hike1, d.y1.hikePct),
    },
    y2: {
      bonusBasis: nullableNum(f.bonusBase2, null) === null ? "yearEnd" : "custom",
      bonusBase: nullableNum(f.bonusBase2, null),
      companyScore: num(f.cps2, d.y2.companyScore),
      ratingFactor: num(f.prf2, d.y2.ratingFactor),
      hikePct: num(f.hike2, d.y2.hikePct),
    },
    tax: {
      ...d.tax,
      standardDeduction: num(f.stdDed, d.tax.standardDeduction),
      cessPct: num(f.cess, d.tax.cessPct),
      rebateIncomeLimit: num(f.rebateLimit, d.tax.rebateIncomeLimit),
      slabs: slabs.length ? slabs : DEFAULT_SLABS,
    },
    scenarios: {
      hikes: typeof f.scnHikes === "string" ? f.scnHikes : d.scenarios.hikes,
      ratings: typeof f.scnFactors === "string" ? f.scnFactors : d.scenarios.ratings,
      companyScores: d.scenarios.companyScores,
      applyToNextYear: f.scnVaryNext === true,
    },
  })
}

function read(key: string): unknown {
  try {
    const text = localStorage.getItem(key)
    return text ? JSON.parse(text) : null
  } catch {
    return null
  }
}

export function upgradeV3(inputs: Inputs): Inputs {
  const basis = (y: Inputs["y1"]): Inputs["y1"] => (y.bonusBasis === "custom" ? y : { ...y, bonusBasis: "yearEnd" })
  return { ...inputs, y1: basis(inputs.y1), y2: basis(inputs.y2) }
}

export function loadInputs(): { inputs: Inputs; source: "saved" | "migrated" | "defaults" } {
  const saved = read(STORAGE_KEY)
  if (saved) return { inputs: sanitise(saved), source: "saved" }
  const previous = read(PREVIOUS_KEY)
  if (previous) return { inputs: upgradeV3(sanitise(previous)), source: "saved" }
  const legacy = migrateLegacy(read(LEGACY_KEY))
  if (legacy) return { inputs: legacy, source: "migrated" }
  return { inputs: DEFAULT_INPUTS, source: "defaults" }
}

export function saveInputs(inputs: Inputs) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(inputs))
  } catch {
    // Storage can be unavailable (private mode, file:// restrictions); the app still works.
  }
}

export function clearInputs() {
  try {
    localStorage.removeItem(STORAGE_KEY)
    localStorage.removeItem(PREVIOUS_KEY)
    localStorage.removeItem(LEGACY_KEY)
  } catch {
    // ignore
  }
}
