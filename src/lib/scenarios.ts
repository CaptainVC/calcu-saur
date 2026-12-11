import { buildModel } from "./payroll"
import type { Inputs } from "./types"

export interface ScenarioRow {
  key: string
  hikePct: number
  ratingFactor: number
  companyScore: number
  isCurrent: boolean
  bonus1: number
  bonusMonthNet: number
  ctc1: number
  ctc2: number
  tax1: number
  tax2: number
  takeHome1: number
  takeHome2: number
}

export function parseNumberList(text: string): number[] {
  const values = text
    .split(/[,\s;]+/)
    .map((t) => Number.parseFloat(t))
    .filter((v) => Number.isFinite(v))
  return [...new Set(values)]
}

const MAX_ROWS = 200

/** Every combination of hike × rating × company score for CTC year 1; the rest comes from `inputs`. */
export function runScenarios(inputs: Inputs): { rows: ScenarioRow[]; truncated: boolean } {
  const { scenarios: s } = inputs
  const hikes = parseNumberList(s.hikes)
  const ratings = parseNumberList(s.ratings)
  const scores = parseNumberList(s.companyScores)
  const hikeList = hikes.length ? hikes : [inputs.y1.hikePct]
  const ratingList = ratings.length ? ratings : [inputs.y1.ratingFactor]
  const scoreList = scores.length ? scores : [inputs.y1.companyScore]

  const rows: ScenarioRow[] = []
  let truncated = false
  outer: for (const hikePct of hikeList) {
    for (const ratingFactor of ratingList) {
      for (const companyScore of scoreList) {
        if (rows.length >= MAX_ROWS) {
          truncated = true
          break outer
        }
        const variant: Inputs = {
          ...inputs,
          y1: { ...inputs.y1, hikePct, ratingFactor, companyScore },
          y2: s.applyToNextYear ? { ...inputs.y2, ratingFactor, companyScore } : inputs.y2,
        }
        const m = buildModel(variant)
        const bonusMonth = m.fy[0].months.find((r) => r.isBonusMonth)
        rows.push({
          key: `${hikePct}|${ratingFactor}|${companyScore}`,
          hikePct,
          ratingFactor,
          companyScore,
          isCurrent:
            hikePct === inputs.y1.hikePct &&
            ratingFactor === inputs.y1.ratingFactor &&
            companyScore === inputs.y1.companyScore,
          bonus1: m.bonuses[0],
          bonusMonthNet: bonusMonth?.net ?? 0,
          ctc1: m.ctc[0].ctc,
          ctc2: m.ctc[1].ctc,
          tax1: m.fy[0].taxTotal,
          tax2: m.fy[1].taxTotal,
          takeHome1: m.fy[0].takeHome,
          takeHome2: m.fy[1].takeHome,
        })
      }
    }
  }
  return { rows, truncated }
}
