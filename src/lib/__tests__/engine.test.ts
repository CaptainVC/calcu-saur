import { describe, expect, it } from "vitest"

import { DEFAULT_INPUTS, DEFAULT_PAY_PERIODS, DEFAULT_TAX_RULES, emptyTdsActuals } from "../defaults"
import { buildModel, fyIndex, sortedPeriods, structureAt } from "../payroll"
import { runScenarios, parseNumberList } from "../scenarios"
import { migrateLegacy, sanitise, upgradeV3 } from "../storage"
import { computeTax, validateSlabs } from "../tax"
import type { Inputs, PayPeriod } from "../types"
import { legacyModel, type LegacyParams } from "./legacy-engine"

const close = (a: number, b: number, tol = 0.01) => expect(Math.abs(a - b)).toBeLessThan(tol)

/** One structure for the whole year — the only shape the v1 calculator understood. */
const flat = (p: Partial<PayPeriod> = {}, rest: Partial<Inputs> = {}): Inputs => ({
  ...DEFAULT_INPUTS,
  sharePlanEnabled: false,
  ...rest,
  payPeriods: [{ fromMonth: 0, label: "", base: 900000, hraPct: 74, employerNpsPct: 14, targetBonusPct: 33, ...p }],
})

describe("computeTax — FY 2026-27 new regime", () => {
  const cases: [number, number][] = [
    [0, 0],
    [700000, 0],
    [1200000, 0], // fully covered by the 87A rebate
    [1210000, 10400], // 87A marginal relief: tax capped at income above ₹12L, + cess
    [2000000, 208000],
    [2400000, 312000],
    [3000000, 499200],
    [5000000, 1123200], // exactly at the surcharge threshold → no surcharge
    [5010000, 1133600], // surcharge marginal relief: 10,80,000 + 10,000, + cess
    [6000000, 1578720], // well past the relief zone → full 10% surcharge
  ]
  it.each(cases)("taxable %d → %d", (income, expected) => {
    close(computeTax(income, DEFAULT_TAX_RULES).total, expected)
  })

  it("splits income across slabs", () => {
    const t = computeTax(1700000, DEFAULT_TAX_RULES)
    expect(t.slabRows.map((r) => r.amount)).toEqual([400000, 400000, 400000, 400000, 100000, 0, 0])
    expect(t.marginalSlabRate).toBe(20)
    close(t.slabTax, 20000 + 40000 + 60000 + 20000)
  })

  it("flags broken slab tables", () => {
    expect(validateSlabs(DEFAULT_TAX_RULES.slabs)).toEqual([])
    expect(validateSlabs([{ upTo: 800000, rate: 5 }, { upTo: 400000, rate: 0 }, { upTo: null, rate: 30 }])).not.toEqual([])
  })
})

function toLegacy(inputs: Inputs, tdsPaid1: number | null): [LegacyParams, Parameters<typeof legacyModel>[1]] {
  const p = sortedPeriods(inputs)[0]
  return [
    {
      hra: p.hraPct / 100, nps: p.employerNpsPct / 100, erPf: inputs.employerPfPct / 100,
      eePf: inputs.employeePfPct / 100, grat: inputs.gratuityPct / 100, bonusPct: p.targetBonusPct / 100,
      pt: inputs.ptMonthly, ptFeb: inputs.ptFebruary, monthsOld: fyIndex(inputs.hikeMonth),
      stdDed: inputs.tax.standardDeduction, mode: inputs.bonusTdsMode === "spread" ? "split" : "feb",
      cfg: {
        slabs: inputs.tax.slabs.map((s) => [s.upTo ?? Infinity, s.rate]),
        cess: inputs.tax.cessPct, rebateLimit: inputs.tax.rebateIncomeLimit,
      },
    },
    {
      base1: p.base, hike1: inputs.y1.hikePct, hike2: inputs.y2.hikePct,
      bonusBase1: p.base, bonusBase2: null,
      cps1: inputs.y1.companyScore, prf1: inputs.y1.ratingFactor,
      cps2: inputs.y2.companyScore, prf2: inputs.y2.ratingFactor, tdsPaid1,
    },
  ]
}

function expectParity(inputs: Inputs, tdsPaid1: number | null = null) {
  const m = buildModel(inputs)
  const [p, i] = toLegacy(inputs, tdsPaid1)
  const l = legacyModel(p, i)
  const feb = fyIndex(2)

  close(m.bonuses[0], l.bonus1)
  close(m.bonuses[1], l.bonus2)
  for (const [ours, theirs] of [[m.fy[0], l.fy1], [m.fy[1], l.fy2]] as const) {
    close(ours.salaryCash, theirs.cash)
    close(ours.employerNps, theirs.nps)
    close(ours.taxableIncome, theirs.taxableWithBonus)
    close(ours.taxWithoutBonus, theirs.taxNoBonus)
    close(ours.taxTotal, theirs.taxTotal)
    close(ours.bonusTax, theirs.bonusTax)
    close(ours.employeePf, theirs.eePf)
    close(ours.professionalTax, theirs.ptTotal)
    close(ours.takeHome, theirs.annualInHand)
    close(ours.months[0].net, theirs.oldInHandM)
    close(ours.months[feb].net, theirs.febInHand)
    close(ours.months[11].net, theirs.marInHand)
    close(ours.months[11].salaryTds, theirs.regTds)
  }
  for (const [ours, theirs] of [[m.ctc[0], l.c1], [m.ctc[1], l.c2]] as const) {
    close(ours.gross, theirs.gross)
    close(ours.ctc, theirs.ctc)
    close(ours.targetBonus, theirs.targetBonus)
    close(ours.ctcAtTarget, theirs.ctcTarget)
  }
}

describe("parity with the v1 calculator (one salary structure all year)", () => {
  it("matches with estimated TDS", () => expectParity(flat()))

  it("matches v1's 'TDS paid before hike' when the same TDS is entered as monthly actuals", () => {
    const actuals = emptyTdsActuals()
    for (let i = 0; i < 10; i++) actuals[0][i] = 16550
    const inputs = flat({}, { tdsActuals: actuals })
    expectParity(inputs, 0)
    // Anchors from the v1 page: Feb 2027 payslip and CTC-2026 bonus.
    const m = buildModel(inputs)
    close(m.bonuses[0], 445500)
    close(m.fy[0].months[fyIndex(2)].net, 0, 2)
  })

  it("matches across 500 random salary structures (hike in Jan or Feb, bonus in Feb)", () => {
    let seed = 42
    const rnd = (min: number, max: number) => {
      seed = (seed * 1664525 + 1013904223) % 2 ** 32
      return min + (seed / 2 ** 32) * (max - min)
    }
    let checked = 0
    while (checked < 500) {
      const inputs = flat(
        { base: Math.round(rnd(300000, 1500000)), hraPct: rnd(20, 80), employerNpsPct: rnd(0, 14), targetBonusPct: rnd(0, 40) },
        {
          employerPfPct: 12,
          employeePfPct: rnd(0, 12),
          gratuityPct: rnd(0, 5),
          ptMonthly: 200,
          ptFebruary: rnd(0, 1) > 0.5 ? 300 : 200,
          hikeMonth: rnd(0, 1) > 0.5 ? 1 : 2,
          bonusMonth: 2,
          bonusTdsMode: rnd(0, 1) > 0.5 ? "spread" : "single",
          y1: { bonusBasis: "prorated", bonusBase: null, companyScore: rnd(0.5, 2), ratingFactor: rnd(0.5, 1.5), hikePct: rnd(0, 20) },
          y2: { bonusBasis: "prorated", bonusBase: null, companyScore: rnd(0.5, 2), ratingFactor: rnd(0.5, 1.5), hikePct: rnd(0, 20) },
        }
      )
      const m = buildModel(inputs)
      // v1 had no surcharge relief, so compare only below the first surcharge threshold.
      if (m.fy[0].taxableIncome > 5e6 || m.fy[1].taxableIncome > 5e6) continue
      expectParity(inputs)
      checked++
    }
  })
})

describe("pay history within the year (your FY 2026-27)", () => {
  const m = buildModel(DEFAULT_INPUTS)
  const fy = m.fy[0]

  it("pays each period's structure in its own months", () => {
    const apr = fy.months[0]
    close(apr.base, 600000 / 12)
    close(apr.hra, (600000 / 12) * 0.88)
    expect(apr.employerNps).toBe(0)
    close(fy.months[1].employerNps, (600000 / 12) * 0.14) // May: corporate NPS starts
    close(fy.months[1].hra, (600000 / 12) * 0.74)
    close(fy.months[7].base, 900000 / 12) // Nov: new role
    close(fy.months[10].base, (900000 * 1.08) / 12) // Feb: hike on the new role
    expect(fy.months.filter((r) => r.payChange).map((r) => [r.label, r.payChange])).toEqual([
      ["May 2026", "Corporate NPS starts"],
      ["Nov 2026", "New role"],
    ])
  })

  it("carries the latest role into the next FY", () => {
    close(m.fy[1].months[0].base, (900000 * 1.08) / 12)
    close(m.fy[1].months[11].base, (900000 * 1.08 * 1.08) / 12)
    close(structureAt(DEFAULT_INPUTS, 30).base, 900000 * 1.08 * 1.08)
  })

  it("pays Feb 2027 salary on the hiked base, but the bonus on the pre-hike base", () => {
    const feb = fy.months[fyIndex(2)]
    close(feb.base, (900000 * 1.08) / 12)
    close(feb.bonus, 900000 * 0.33 * 1.5)
    close(m.bonuses[0], 445500)
    // CTC 2027 bonus (Feb 2028): pre-hike base is the Feb 2027 hiked base, before the Feb 2028 hike.
    close(m.bonuses[1], 900000 * 1.08 * 0.33 * 1.5)
    close(m.fy[1].months[fyIndex(2)].base, (900000 * 1.08 * 1.08) / 12)
  })

  it("can pro-rate the CTC 2026 bonus across both roles (Feb–Oct old, Nov–Jan new)", () => {
    const pm = buildModel({ ...DEFAULT_INPUTS, y1: { ...DEFAULT_INPUTS.y1, bonusBasis: "prorated" } })
    const d = pm.bonusDetails[0]
    close(d.target, 0.33 * ((600000 * 9 + 900000 * 3) / 12))
    close(pm.bonuses[0], d.target * 1.5)
    expect(d.segments.map((s) => [s.from, s.to, s.months])).toEqual([
      ["Feb 2026", "Oct 2026", 9],
      ["Nov 2026", "Jan 2027", 3],
    ])
  })

  it("supports a custom bonus base", () => {
    const custom = buildModel({ ...DEFAULT_INPUTS, y1: { ...DEFAULT_INPUTS.y1, bonusBasis: "custom", bonusBase: 1000000 } })
    close(custom.bonuses[0], 1000000 * 0.33 * 1.5)
  })

  it("re-projects TDS after each pay change so salary TDS adds up to the salary tax", () => {
    close(fy.months.reduce((a, r) => a + r.salaryTds, 0), fy.taxWithoutBonus, 1)
    expect(fy.months[7].salaryTds).toBeGreaterThan(fy.months[6].salaryTds) // new role → higher TDS
    close(fy.balanceAtFiling, 0, 1)
  })

  it("uses payslip TDS where entered and estimates the rest", () => {
    const actuals = emptyTdsActuals()
    actuals[0][0] = 5000
    actuals[0][1] = 5000
    const a = buildModel({ ...DEFAULT_INPUTS, tdsActuals: actuals }).fy[0]
    expect(a.months[0].salaryTds).toBe(5000)
    expect(a.months[0].tdsActual).toBe(true)
    expect(a.actualTdsMonths).toBe(2)
    close(a.months.reduce((acc, r) => acc + r.salaryTds, 0), a.taxWithoutBonus, 1)
  })
})

describe("monthly schedule", () => {
  const variants: Partial<Inputs>[] = [
    {},
    { bonusTdsMode: "spread" },
    { hikeMonth: 3, bonusMonth: 1, bonusTdsMode: "spread" },
    { tdsActuals: [Array(12).fill(60000), Array(12).fill(null)] }, // over-deducted → refund
    { payPeriods: [{ ...DEFAULT_PAY_PERIODS[0], base: 6000000 }] }, // surcharge + 7.5L perquisite
  ]
  it.each(variants.map((v, i) => [i, v] as const))("variant %d reconciles payroll to annual totals", (_, patch) => {
    const m = buildModel({ ...DEFAULT_INPUTS, ...patch })
    for (const fy of m.fy) {
      const sum = (f: (r: (typeof fy.months)[number]) => number) => fy.months.reduce((a, r) => a + f(r), 0)
      close(sum((r) => r.base + r.hra), fy.salaryCash)
      close(sum((r) => r.bonus), fy.bonus)
      close(sum((r) => r.employeePf), fy.employeePf)
      close(sum((r) => r.professionalTax), fy.professionalTax)
      close(fy.netFromPayroll - fy.balanceAtFiling, fy.takeHome)
      expect(fy.months.filter((r) => r.isBonusMonth)).toHaveLength(1)
    }
  })

  describe("employee share program", () => {
    it("deducts exactly ₹10,000 in each of Jan–Nov 2027 without changing tax", () => {
      const enabled = buildModel(DEFAULT_INPUTS)
      const disabled = buildModel({ ...DEFAULT_INPUTS, sharePlanEnabled: false })
      for (let fyIndex = 0; fyIndex < 2; fyIndex++) {
        const fy = enabled.fy[fyIndex]
        const baseline = disabled.fy[fyIndex]
        fy.months.forEach((month, i) => {
          const expected = fyIndex === 0 ? (i >= 9 ? 10000 : 0) : (i <= 7 ? 10000 : 0)
          expect(month.shareContribution).toBe(expected)
          close(baseline.months[i].net - month.net, expected)
          close(month.salaryTds + month.bonusTds, baseline.months[i].salaryTds + baseline.months[i].bonusTds)
        })
        expect(fy.shareContribution).toBe(fyIndex === 0 ? 30000 : 80000)
        close(baseline.takeHome - fy.takeHome, fy.shareContribution)
        close(fy.netFromPayroll - fy.balanceAtFiling, fy.takeHome)
        expect(fy.taxableIncome).toBe(baseline.taxableIncome)
        expect(fy.taxTotal).toBe(baseline.taxTotal)
      }
    })

    it("uses calendar dates even when the model starts in a different financial year", () => {
      const model = buildModel({ ...DEFAULT_INPUTS, startYear: 2027 })
      expect(model.fy[0].shareContribution).toBe(80000)
      expect(model.fy[1].shareContribution).toBe(0)
      expect(model.fy[0].months[8].label).toBe("Dec 2027")
      expect(model.fy[0].months[8].shareContribution).toBe(0)
      expect(model.fy[0].months[9].label).toBe("Jan 2028")
      expect(model.fy[0].months[9].shareContribution).toBe(0)
    })
  })

  it("reports a refund when payslip TDS exceeds the tax", () => {
    const m = buildModel({ ...DEFAULT_INPUTS, tdsActuals: [Array(12).fill(60000), Array(12).fill(null)] })
    expect(m.fy[0].balanceAtFiling).toBeLessThan(0)
  })

  it("taxes employer retirement contributions above ₹7.5L", () => {
    const m = buildModel(flat({ base: 4000000 }))
    close(m.fy[0].retirementExcess, m.fy[0].employerNps + m.fy[0].employerPf - 750000)
    expect(m.fy[0].retirementExcess).toBeGreaterThan(0)
  })
})

describe("scenarios", () => {
  it("parses lists leniently and de-duplicates", () => {
    expect(parseNumberList("8, 10 12;; abc 8")).toEqual([8, 10, 12])
  })

  it("marks the row that matches the current inputs and agrees with the model", () => {
    const { rows } = runScenarios(DEFAULT_INPUTS)
    expect(rows).toHaveLength(6)
    const current = rows.filter((r) => r.isCurrent)
    expect(current).toHaveLength(1)
    const m = buildModel(DEFAULT_INPUTS)
    close(current[0].tax1, m.fy[0].taxTotal)
    close(current[0].ctc2, m.ctc[1].ctc)
  })
})

describe("storage", () => {
  it("migrates v1 saved state into a single pay period", () => {
    const migrated = migrateLegacy({
      fields: { base: "1500000", monthsOld: "9", bonusBase1: "1500000", bonusBase2: "", bonusTaxMode: "split", prf1: "1.33", scnVaryNext: true },
      slabs: [[400000, 0], [null, 30]],
    })!
    expect(migrated.payPeriods).toHaveLength(1)
    expect(migrated.payPeriods[0].base).toBe(1500000)
    expect(migrated.hikeMonth).toBe(1)
    expect(migrated.y1.bonusBasis).toBe("yearEnd")
    expect(migrated.y2.bonusBasis).toBe("yearEnd")
    expect(migrated.bonusTdsMode).toBe("spread")
    expect(migrated.y1.ratingFactor).toBe(1.33)
    expect(migrated.scenarios.applyToNextYear).toBe(true)
    expect(migrated.tax.slabs).toEqual([{ upTo: 400000, rate: 0 }, { upTo: null, rate: 30 }])
  })

  it("upgrades an untouched v3 structure to the real pay history, keeps a customised one", () => {
    const v3 = { base: 900000, hraPct: 74, employerNpsPct: 14, targetBonusPct: 33, tdsBeforeHikeY1: 0, retirement: { epfOpening: 400000 } }
    const upgraded = sanitise(v3)
    expect(upgraded.payPeriods).toEqual(DEFAULT_PAY_PERIODS)
    expect(upgraded.retirement.epfOpening).toBe(400000)
    expect(sanitise({ ...v3, base: 1300000 }).payPeriods).toEqual([
      { fromMonth: 0, label: "Salary", base: 1300000, hraPct: 74, employerNpsPct: 14, targetBonusPct: 33 },
    ])
  })

  it("resets the auto-saved pro-rated bonus basis from v3 to pre-hike, but keeps custom", () => {
    const v3 = sanitise({ y1: { bonusBasis: "prorated" }, y2: { bonusBasis: "custom", bonusBase: 900000 } })
    const up = upgradeV3(v3)
    expect(up.y1.bonusBasis).toBe("yearEnd")
    expect(up.y2.bonusBasis).toBe("custom")
    expect(up.y2.bonusBase).toBe(900000)
  })

  it("falls back to defaults for garbage", () => {
    expect(sanitise("nope")).toEqual(DEFAULT_INPUTS)
    const s = sanitise({ hikeMonth: 7, tax: { slabs: [] }, payPeriods: [], tdsActuals: "x" })
    expect(s.hikeMonth).toBe(DEFAULT_INPUTS.hikeMonth)
    expect(s.payPeriods).toEqual(DEFAULT_PAY_PERIODS)
    expect(s.tdsActuals).toEqual(emptyTdsActuals())
    expect(s.tax.slabs).toEqual(DEFAULT_INPUTS.tax.slabs)
  })

  it("round-trips through JSON", () => {
    const actuals = emptyTdsActuals()
    actuals[0][3] = 12345
    const inputs = { ...DEFAULT_INPUTS, tdsActuals: actuals }
    expect(sanitise(JSON.parse(JSON.stringify(inputs)))).toEqual(inputs)
  })

  it("defaults the share program on for old saved inputs and preserves an explicit opt-out", () => {
    expect(sanitise({}).sharePlanEnabled).toBe(true)
    expect(sanitise({ sharePlanEnabled: false }).sharePlanEnabled).toBe(false)
  })
})
