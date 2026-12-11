// Verbatim port of the v1 single-file calculator's engine (legacy/salary-calculator.v1.html),
// used only to prove the rewrite reproduces its numbers.

type Cfg = { slabs: [number, number][]; cess: number; rebateLimit: number }
export interface LegacyParams {
  hra: number; nps: number; erPf: number; eePf: number; grat: number; bonusPct: number
  pt: number; ptFeb: number; monthsOld: number; stdDed: number; mode: "feb" | "split"; cfg: Cfg
}
export interface LegacyInputs {
  base1: number; hike1: number; hike2: number; bonusBase1: number; bonusBase2: number | null
  cps1: number; prf1: number; cps2: number; prf2: number; tdsPaid1: number | null
}

function taxOn(income: number, cfg: Cfg) {
  if (income <= 0) return 0
  let tax = 0, prev = 0
  for (const [lim, rate] of cfg.slabs) {
    if (income > prev) tax += (Math.min(income, lim) - prev) * rate / 100
    prev = lim
  }
  tax = income <= cfg.rebateLimit ? 0 : Math.min(tax, income - cfg.rebateLimit)
  const sc = income > 2e7 ? 0.25 : income > 1e7 ? 0.15 : income > 5e6 ? 0.10 : 0
  return tax * (1 + sc) * (1 + cfg.cess / 100)
}

function fy(p: LegacyParams, baseOld: number, baseNew: number, bonus: number, tdsPaid: number | null) {
  const mOld = p.monthsOld, mNew = 12 - mOld
  const bOld = baseOld / 12, bNew = baseNew / 12
  const basicTotal = bOld * mOld + bNew * mNew
  const cash = basicTotal * (1 + p.hra)
  const nps = basicTotal * p.nps
  const npsDed = Math.min(nps, basicTotal * 0.14)
  const eePf = basicTotal * p.eePf
  const ptTotal = p.pt * 11 + p.ptFeb
  const grossNoBonus = cash + nps
  const taxableNoBonus = Math.max(0, grossNoBonus - p.stdDed - npsDed)
  const taxableWithBonus = taxableNoBonus + bonus
  const taxNoBonus = taxOn(taxableNoBonus, p.cfg)
  const taxTotal = taxOn(taxableWithBonus, p.cfg)
  const bonusTax = taxTotal - taxNoBonus
  if (tdsPaid == null) {
    const projected = taxOn(Math.max(0, baseOld * (1 + p.hra + p.nps) - p.stdDed - Math.min(baseOld * p.nps, baseOld * 0.14)), p.cfg)
    tdsPaid = projected / 12 * mOld
  }
  const regTds = mNew > 0 ? Math.max(0, (taxNoBonus - tdsPaid) / mNew) : 0
  const febBonusTax = p.mode === "feb" || mNew < 2 ? bonusTax : bonusTax / 2
  const marBonusTax = bonusTax - febBonusTax
  const newCashM = bNew * (1 + p.hra), newPfM = bNew * p.eePf
  const oldInHandM = bOld * (1 + p.hra) - bOld * p.eePf - p.pt - (mOld ? tdsPaid / mOld : 0)
  const febInHand = newCashM + bonus - newPfM - p.ptFeb - regTds - febBonusTax
  const marInHand = newCashM - newPfM - p.pt - regTds - marBonusTax
  const annualInHand = cash + bonus - eePf - ptTotal - taxTotal
  return { cash, nps, npsDed, eePf, ptTotal, taxableWithBonus, taxNoBonus, taxTotal, bonusTax, regTds,
    febBonusTax, oldInHandM, febInHand, marInHand, annualInHand, bonus }
}

function ctcYear(p: LegacyParams, base: number, bonus: number) {
  const parts = { base, hra: base * p.hra, nps: base * p.nps, bonus, erPf: base * p.erPf, grat: base * p.grat, gross: 0, ctc: 0, targetBonus: 0, ctcTarget: 0 }
  parts.gross = parts.base + parts.hra + parts.nps + parts.bonus
  parts.ctc = parts.gross + parts.erPf + parts.grat
  parts.targetBonus = base * p.bonusPct
  parts.ctcTarget = parts.ctc - bonus + parts.targetBonus
  return parts
}

export function legacyModel(p: LegacyParams, i: LegacyInputs) {
  const base1 = i.base1
  const base2 = base1 * (1 + i.hike1 / 100)
  const base3 = base2 * (1 + i.hike2 / 100)
  const bonus1 = i.bonusBase1 * p.bonusPct * i.cps1 * i.prf1
  const bonus2 = (i.bonusBase2 ?? base2) * p.bonusPct * i.cps2 * i.prf2
  return {
    base1, base2, base3, bonus1, bonus2,
    fy1: fy(p, base1, base2, bonus1, i.tdsPaid1),
    fy2: fy(p, base2, base3, bonus2, null),
    c1: ctcYear(p, base1, bonus1),
    c2: ctcYear(p, base2, bonus2),
  }
}
