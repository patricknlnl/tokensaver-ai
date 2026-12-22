// Credit bought in advance (LeanMap/tegoed.json). While there is credit, the paid features are open, and of each counted saving
// a share (AANDEEL) is taken off it. No monthly maximum. When it is used up, the plugin goes back to the free version by itself:
// the paid features close, everything free keeps working. Codes are signed by the seller; hooks/tegoed.mjs checks the signature.
// Each code is bound to one computer by the server; its proof (`bewijs`, a signed activation) is checked by hooks/tegoed.mjs, and only
// codes with a good proof count (`echt`). Not tamper-proof: what was taken off (`af`) lives on this machine, like any local licence.
// From 0.61.0 (v2, tegoed per account) the credit lives on the Claude account at the server: the file keeps the last signed balance
// (`stand`, a ts2 proof checked by hooks/tegoed.mjs) and what was taken off here since (`lokaalAf`), sent on every 5 minutes, from
// AF_DREMPEL, and at the end of a session. The credit here = stand.saldo - lokaalAf, and only while the proof's time has not passed.
// A v1 file stays readable and keeps working as before until the server knows the account routes.
import { leesLicentie } from './licentie'
import type { Licentie } from './licentie'
import { AANDEEL, AANDEEL_NIEUW, grondslag, planPrijs, spaarBeeld } from './spaar'
import { dollar } from './geld'
import { t } from './taal'
import type { Abo, SpaarBoek } from './spaar'

/** One activated code: its id, the credit it gives (dollars), what was paid for it, the day it was made, and the server's signed
 * proof that it is used on this computer. */
export type Code = { id: string; usd: number; betaald: number; d: string; bewijs?: string }
/** `af`: dollars taken off so far. `opGemeld`: the 'credit used up' message was given for the current credit. `perDag`: what was
 * taken off per day (the last DAGEN_BEWAARD days), to say how long the credit lasts. */
export type Tegoed = {
  v: 1 | 2
  codes: Code[]
  af: number
  opGemeld: boolean
  perDag?: Record<string, number>
  bijladen?: Bijladen
  /** v2: the account key the balance is of (hash, or "m:" + computer). */
  account?: string
  /** v2: the last balance the server signed. */
  stand?: TegoedStand
  /** v2: dollars taken off here since that balance, not yet settled by the server. */
  lokaalAf?: number
  /** v2: per other account signed in on this computer before, what was taken off for it and not yet sent, with the n of its last proof. */
  apart?: Record<string, { n: number; lokaalAf: number }>
  /** v2, unsigned, from the server: computers on the account; whether the account had its welcome credit. */
  computers?: number
  /** v2, unsigned, from the server (from the switch to 10% on): dollars of the balance still charged at 5%. Without it everything is at 5%. */
  oud?: number
  welkom?: boolean
  /** v2, unsigned, from the server: the account's referral code (8 characters) and the dollars earned by referrals. */
  ref?: string
  verdiend?: number
  /** v2, unsigned, from the server: dollars still pending (30 days or under review), dollars payable, and the payout request. */
  wacht?: number
  uitbetaalbaar?: number
  aanvraag?: Aanvraag
  /** Costs (grondslag dollars) of a settlement without saving, not yet set off against a later saving; 0 or more. */
  kostOpen?: number
  /** v2, worked out (never stored): the proof's time has passed. */
  verlopen?: boolean
}
/** A balance signed by the server (ts2): dollars on the account, valid until `tot`, its number `n`, the proof itself. */
export type Aanvraag = { usd: number; status: 'aangevraagd' | 'goedgekeurd' | 'geweigerd' }
export type TegoedStand = { saldo: number; tot: string; n: number; bewijs: string }
/** What hooks/tegoed.mjs prints after tegoedstand, af, migreer, welkom (v2): a new balance, or why not. `geen`: the server does not know
 * the account routes or cannot be reached (stay on v1). `teVeel`: a sixth computer on the account. */
export type StandUit = { stand: TegoedStand & { a: string }; verrekend: number; vanN?: number; computers?: number; oud?: number; welkom?: boolean; ref?: string; verdiend?: number; wacht?: number; uitbetaalbaar?: number; aanvraag?: Aanvraag; bijladen?: { bedrag: number; onder: number; maand: number; aan: boolean }; af?: number }
export type StandFout = { fout: string; geen: boolean; teVeel: boolean; klaar: boolean; wacht?: number; stand?: undefined }
/** Send what was taken off here from this much on, or when the last send is this long ago. */
export const AF_DREMPEL = 0.25
/**
 * At most this many other accounts keep what was taken off for them apart (pasStandToe), so the file stays small. Past it the one kept
 * apart longest is dropped, and what it held is lost to the seller: it can only be settled under that account's own last proof, which
 * needs that account signed in here again, and a ninth account in between is rare. Each amount is below AF_DREMPEL or a few minutes'
 * use, since it is sent from AF_DREMPEL on and every AF_WACHT.
 */
export const APART_MAX = 8
export const AF_WACHT = 5 * 60_000
/** A proof still counts this long after its time (clocks differ a little). */
export const SPELING_MS = 10 * 60_000
/** Automatic top-ups, chosen when buying: below `onder` dollars of credit the server pays `bedrag` again with the kept card, at most
 * `maand` a month. `abo` and `sleutel` name this computer's right to ask (hooks/tegoed.mjs bijladen). `laatst`: when the plugin last
 * asked (ms); `fout`: why it went off. */
export type Bijladen = { abo: string; sleutel: string; bedrag: number; onder: number; maand: number; aan: boolean; laatst?: number; fout?: string }
export const DAGEN_BEWAARD = 14
/** After asking for a top-up, the next ask waits this long (also after a failure: no hammering on a refused card or a full month). */
export const BIJLAAD_WACHT = 60 * 60_000
export const leegTegoed = (): Tegoed => ({ v: 1, codes: [], af: 0, opGemeld: false })

const getal = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
const REF = /^[A-Z0-9]{8}$/
/** A payout request as the server sends it: dollars of zero or more and one of the three statuses; else nothing. */
export const leesAanvraag = (x: unknown): Aanvraag | undefined => {
  const o = x as Partial<Aanvraag> | null
  return o && typeof o === 'object' && getal(o.usd) && o.usd >= 0 && (o.status === 'aangevraagd' || o.status === 'goedgekeurd' || o.status === 'geweigerd') ? { usd: o.usd, status: o.status } : undefined
}
/** The server's unsigned referral fields, kept only when valid (an 8-character code, dollars of zero or more). */
const leesRefVeld = (o: { ref?: unknown; verdiend?: unknown; wacht?: unknown; uitbetaalbaar?: unknown; aanvraag?: unknown }): Pick<Tegoed, 'ref' | 'verdiend' | 'wacht' | 'uitbetaalbaar' | 'aanvraag'> => ({
  ...(typeof o.ref === 'string' && REF.test(o.ref) ? { ref: o.ref } : {}),
  ...(getal(o.verdiend) && o.verdiend >= 0 ? { verdiend: o.verdiend } : {}),
  ...(getal(o.wacht) && o.wacht >= 0 ? { wacht: o.wacht } : {}),
  ...(getal(o.uitbetaalbaar) && o.uitbetaalbaar >= 0 ? { uitbetaalbaar: o.uitbetaalbaar } : {}),
  ...(leesAanvraag(o.aanvraag) ? { aanvraag: leesAanvraag(o.aanvraag) } : {}),
})
const r6 = (x: number) => Math.round(x * 1e6) / 1e6
const isStand = (x: unknown): x is TegoedStand => {
  const s = x as Partial<TegoedStand> | null

  return !!s && typeof s === 'object' && getal(s.saldo) && s.saldo >= 0 && typeof s.tot === 'string' && Number.isInteger(s.n) && (s.n as number) > 0 && typeof s.bewijs === 'string'
}
export const leesBijladen = (x: unknown): Bijladen | null => {
  const b = x as Partial<Bijladen> | null
  if (!b || typeof b !== 'object' || typeof b.abo !== 'string' || !/^[\w-]{4,64}$/.test(b.abo) || typeof b.sleutel !== 'string' || !/^[\w-]{20,100}$/.test(b.sleutel)) return null
  if (!getal(b.bedrag) || !getal(b.onder) || !getal(b.maand) || b.bedrag <= 0 || b.onder < 0) return null

  return {
    abo: b.abo,
    sleutel: b.sleutel,
    bedrag: b.bedrag,
    onder: b.onder,
    maand: b.maand,
    aan: b.aan !== false,
    ...(getal(b.laatst) ? { laatst: b.laatst } : {}),
    ...(typeof b.fout === 'string' && b.fout ? { fout: b.fout.slice(0, 300) } : {}),
  }
}
export const isCode = (x: unknown): x is Code => {
  const c = x as Partial<Code> | null

  return !!c && typeof c.id === 'string' && /^[\w-]{4,64}$/.test(c.id) && getal(c.usd) && c.usd > 0 && c.usd <= 1_000_000 && getal(c.betaald) && c.betaald >= 0 && typeof c.d === 'string' && (c.bewijs === undefined || typeof c.bewijs === 'string')
}
export const leesTegoed = (tekst: string): Tegoed => {
  try {
    const o = JSON.parse(tekst) as Partial<Tegoed> | null
    if (o && o.v === 2) return leesV2(o)
    if (!o || o.v !== 1 || !Array.isArray(o.codes) || !getal(o.af)) return leegTegoed()

    const perDag = Object.fromEntries(Object.entries(o.perDag && typeof o.perDag === 'object' ? o.perDag : {}).filter(([d, n]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && getal(n) && n > 0))

    const bijladen = leesBijladen(o.bijladen)

    return { v: 1, codes: o.codes.filter(isCode), af: Math.max(0, o.af), opGemeld: o.opGemeld === true, ...kostOpenVan(o), ...(Object.keys(perDag).length ? { perDag } : {}), ...(bijladen ? { bijladen } : {}) }
  } catch {
    return leegTegoed()
  }
}
/** The server's unsigned `oud` (from the switch to 10% on): dollars of zero or more, else nothing (then everything is at 5%). */
const leesOud = (o: { oud?: unknown }): Pick<Tegoed, 'oud'> => (getal(o.oud) && o.oud >= 0 ? { oud: o.oud } : {})
// a file from before 0.61.4 has none: nothing open
const kostOpenVan = (o: Partial<Tegoed>) => (getal(o.kostOpen) && o.kostOpen > 0 && o.kostOpen < 1e9 ? { kostOpen: r6(o.kostOpen) } : {})
const leesV2 = (o: Partial<Tegoed>): Tegoed => {
  const perDag = Object.fromEntries(Object.entries(o.perDag && typeof o.perDag === 'object' ? o.perDag : {}).filter(([d, n]) => /^\d{4}-\d{2}-\d{2}$/.test(d) && getal(n) && n > 0))
  const bijladen = leesBijladen(o.bijladen)
  const apart = Object.fromEntries(
    Object.entries(o.apart && typeof o.apart === 'object' ? o.apart : {})
      .filter(([k, x]) => k && x && Number.isInteger(x.n) && x.n > 0 && getal(x.lokaalAf) && x.lokaalAf > 0)
      .map(([k, x]) => [k, { n: x.n, lokaalAf: r6(x.lokaalAf) }])
      .slice(-APART_MAX),
  )

  return {
    v: 2,
    ...(Object.keys(apart).length ? { apart } : {}),
    codes: Array.isArray(o.codes) ? o.codes.filter(isCode) : [],
    af: 0,
    opGemeld: o.opGemeld === true,
    lokaalAf: getal(o.lokaalAf) && o.lokaalAf > 0 ? r6(o.lokaalAf) : 0,
    ...(typeof o.account === 'string' && o.account ? { account: o.account } : {}),
    ...(isStand(o.stand) ? { stand: { saldo: o.stand.saldo, tot: o.stand.tot, n: o.stand.n, bewijs: o.stand.bewijs } } : {}),
    ...(Number.isInteger(o.computers) && (o.computers as number) >= 0 ? { computers: o.computers } : {}),
    ...leesOud(o),
    ...(typeof o.welkom === 'boolean' ? { welkom: o.welkom } : {}),
    ...leesRefVeld(o),
    ...kostOpenVan(o),
    ...(Object.keys(perDag).length ? { perDag } : {}),
    ...(bijladen ? { bijladen } : {}),
  }
}
/** A v2 balance proof whose time (plus SPELING_MS) has passed at `nu`. */
export const isVerlopen = (s: { tot: string }, nu: number) => !(nu <= Date.parse(s.tot) + SPELING_MS)
export const totaal = (t: Tegoed) => (t.v === 2 ? (t.stand?.saldo ?? 0) : t.codes.reduce((s, c) => s + c.usd, 0))
/** v2: the signed balance less what was taken off here, nought without a balance or when its proof has expired. */
export const saldo = (t: Tegoed) =>
  t.v === 2 ? (t.stand && !t.verlopen ? Math.max(0, r6(t.stand.saldo - (t.lokaalAf ?? 0))) : 0) : Math.max(0, Math.round((totaal(t) - t.af) * 1e6) / 1e6)

/** A code is used once: the same id again changes nothing. A new code makes the 'used up' message possible again. */
export const voegCode = (t: Tegoed, c: Code): { tegoed: Tegoed; nieuw: boolean } =>
  t.codes.some(x => x.id === c.id) ? { tegoed: t, nieuw: false } : { tegoed: { ...t, codes: [...t.codes, c], opGemeld: false }, nieuw: true }

/** What the savings booked since the last save cost: the share of what the saver itself left out, on the API in dollars, on a
 * subscription as the share of its price (only once that could be measured). Never of an estimate, never of a cheaper model the person chose.
 * The price is the plan's list price (standaardPrijs: Pro $20, Max 5x $100, Max 20x $200), never the one typed with
 * /tokensaver abonnement, which only changes what the panel shows; a paid plan without a known price counts as the lowest one (planPrijs), and the panel says so. */
export const afschrijving = (erbij: SpaarBoek, abo: Abo, plan: string): number => afrekening(erbij, abo, plan, 0).bedrag
/** As afschrijving, with costs carried over: `kostOpen` (costs of earlier settlements not yet set off) comes off this grondslag first,
 * and what stays negative is carried on. So the share taken over time is 5% of (saving less costs), however often it is settled,
 * and never below nought. */
/** `oudRest`: the dollars of the balance still charged at 5% (see aandeelTekst); without it everything is at 5%. The saving that
 * still falls under them is charged at 5%, the rest at 10%. Computed once for the whole settlement, so a split into parts does not change the amount. */
export const afrekening = (erbij: SpaarBoek, abo: Abo, plan: string, kostOpen: number, oudRest?: number): { bedrag: number; kostOpen: number } => {
  const t = spaarBeeld(erbij, '9999-12-31').totaal
  const g = grondslag(t.eigen, { ...abo, prijsMaand: planPrijs(plan).prijs }).bedrag - (Number.isFinite(kostOpen) && kostOpen > 0 ? kostOpen : 0)
  if (!(g > 0)) return { bedrag: 0, kostOpen: r6(-g) }
  if (oudRest === undefined) return { bedrag: g * AANDEEL, kostOpen: 0 }
  const vijfProcent = Math.min(g, Math.max(0, oudRest) / AANDEEL)

  return { bedrag: vijfProcent * AANDEEL + (g - vijfProcent) * AANDEEL_NIEUW, kostOpen: 0 }
}
/** The dollars of the balance still charged at 5%: the server's `oud` less what was taken off since; undefined without `oud` (then all is at 5%). */
export const oudOver = (t: Tegoed): number | undefined => (t.oud === undefined ? undefined : Math.max(0, r6(t.oud - (t.lokaalAf ?? 0))))
/** The percentage that applies now, for the panel: 5% for all of it (no `oud` from the server), 10% when none of the balance is at 5% any more,
 * and both when some is: '5% on earlier credit, then 10%'. */
export const aandeelTekst = (tegoed: Tegoed): string => {
  const over = oudOver(tegoed)
  if (over === undefined) return `${Math.round(AANDEEL * 100)}%`
  if (over <= 0) return `${Math.round(AANDEEL_NIEUW * 100)}%`
  if (over >= saldo(tegoed)) return `${Math.round(AANDEEL * 100)}%`

  return t('5% op eerder tegoed, daarna 10%', '5% on earlier credit, then 10%')
}
/** Takes `bedrag` off, never below nought, and books it on `dag` (yyyy-mm-dd) when given. `isOp`: the credit ran out just now and
 * the message was not given yet. */
export const schrijfAf = (t: Tegoed, bedrag: number, dag?: string): { tegoed: Tegoed; isOp: boolean } => {
  if (!(bedrag > 0) || saldo(t) <= 0) return { tegoed: t, isOp: false }
  if (t.v === 2) {
    const deel = Math.min(saldo(t), bedrag)
    const perDag2 = dag ? boekDag(t.perDag ?? {}, dag, deel) : t.perDag
    const n2 = { ...t, lokaalAf: r6((t.lokaalAf ?? 0) + deel), ...(perDag2 ? { perDag: perDag2 } : {}) }
    const isOp2 = saldo(n2) <= 0 && !t.opGemeld

    return { tegoed: isOp2 ? { ...n2, opGemeld: true } : n2, isOp: isOp2 }
  }
  const af = Math.min(totaal(t), t.af + bedrag)
  const perDag = dag ? boekDag(t.perDag ?? {}, dag, af - t.af) : t.perDag
  const n = { ...t, af, ...(perDag ? { perDag } : {}) }
  const isOp = saldo(n) <= 0 && !t.opGemeld

  return { tegoed: isOp ? { ...n, opGemeld: true } : n, isOp }
}
/** Adds a day's amount; keeps only the last DAGEN_BEWAARD days. */
export const boekDag = (perDag: Record<string, number>, dag: string, bedrag: number): Record<string, number> => {
  const n = { ...perDag, [dag]: Math.round(((perDag[dag] ?? 0) + bedrag) * 1e6) / 1e6 }

  return Object.fromEntries(Object.entries(n).sort(([a], [b]) => (a < b ? -1 : 1)).slice(-DAGEN_BEWAARD))
}
const dagMin = (dag: string, n: number) => new Date(Date.parse(`${dag}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10)
/** Days the credit lasts at the pace of the last 7 days (today included), rounded up; null when nothing was taken off then. */
export const dagenOver = (t: Tegoed, vandaag: string): number | null => {
  const van = dagMin(vandaag, 6)
  const week = Object.entries(t.perDag ?? {}).reduce((s, [d, n]) => (d >= van && d <= vandaag ? s + n : s), 0)
  if (!(week > 0) || saldo(t) <= 0) return null

  return Math.max(1, Math.ceil(saldo(t) / (week / 7)))
}
/** Time to ask for an automatic top-up: it is on, the credit is below its threshold, and the last ask is long enough ago. */
export const moetBijladen = (t: Tegoed, nu: number) => {
  const b = t.bijladen

  return !!b?.aan && saldo(t) < b.onder && !(b.laatst !== undefined && nu - b.laatst >= 0 && nu - b.laatst < BIJLAAD_WACHT)
}
/** What `tegoed.mjs bijladen` printed: a new code (with its proof), or why not and whether it is off from now on. */
export const leesBijlaadUit = (stdout: string): { code: Code } | { fout: string; uit: boolean } => {
  try {
    const o = JSON.parse(stdout.trim()) as { code?: unknown; fout?: unknown; uit?: unknown } | null
    if (o && isCode(o.code) && typeof o.code.bewijs === 'string') return { code: o.code }
    if (o && typeof o.fout === 'string') return { fout: o.fout, uit: o.uit === true }
  } catch {
    // below
  }

  return { fout: t('Automatisch bijladen gaf geen antwoord.', 'The automatic top-up gave no answer.'), uit: false }
}
/** What `tegoed.mjs uitbetaal` printed: the payout request, or why not. */
export const leesUitbetaalUit = (stdout: string): { aanvraag: Aanvraag } | { fout: string } => {
  try {
    const o = JSON.parse(stdout.trim()) as { aanvraag?: unknown; fout?: unknown } | null
    const a = leesAanvraag(o?.aanvraag)
    if (a) return { aanvraag: a }
    if (o && typeof o.fout === 'string') return { fout: o.fout }
  } catch {
    // below
  }

  return { fout: t('Uitbetaling aanvragen gaf geen antwoord.', 'Requesting a payout gave no answer.') }
}
/** The line `tegoed.mjs welkom` prints: the welcome code with its proof, or why not (`klaar`: asking again will not help). */
export const leesWelkomUit = (stdout: string): { code: Code } | { fout: string; klaar: boolean } => {
  try {
    const o = JSON.parse(stdout.trim()) as { code?: unknown; fout?: unknown; klaar?: unknown } | null
    if (o && isCode(o.code) && typeof o.code.bewijs === 'string') return { code: o.code }
    if (o && typeof o.fout === 'string') return { fout: o.fout, klaar: o.klaar === true }
  } catch {
    // below
  }

  return { fout: t('Het welkomsttegoed gaf geen antwoord.', 'The welcome credit gave no answer.'), klaar: false }
}
/** A welcome credit (the server gives it once per computer and account): its id starts with w. */
export const isWelkom = (c: { id: string }) => c.id.startsWith('w')
/** The automatic top-up the server handed out with an activation (`tegoed.mjs activeer` prints it with the code). */
export const leesBijladenUit = (stdout: string): Bijladen | null => {
  try {
    return leesBijladen((JSON.parse(stdout.trim()) as { bijladen?: unknown } | null)?.bijladen)
  } catch {
    return null
  }
}
/** One line for the settings page. */
export const bijladenTekst = (b: Bijladen | undefined) =>
  !b
    ? t('uit; aanzetten doe je bij Tegoed kopen', 'off; turn it on under Buy credit')
    : b.aan
      ? t(`aan: ${dollar(b.bedrag)} erbij onder ${dollar(b.onder)}, hoogstens ${dollar(b.maand)} per maand`, `on: ${dollar(b.bedrag)} added below ${dollar(b.onder)}, at most ${dollar(b.maand)} a month`)
      : `${t('uit', 'off')}${b.fout ? `: ${b.fout}` : ''}`
/** The line hooks/tegoed.mjs prints for a good code (check, or activeer with its proof); null for anything else. */
export const leesCodeUit = (stdout: string): Code | null => {
  try {
    const o: unknown = JSON.parse(stdout.trim())
    if (!isCode(o)) return null

    return { id: o.id, usd: o.usd, betaald: o.betaald, d: o.d, ...(typeof o.bewijs === 'string' ? { bewijs: o.bewijs } : {}) }
  } catch {
    return null
  }
}
/** What `tegoed.mjs alles` found really signed for this computer: the codes (amounts as signed) and the licence, if any. */
/** `stand` (v2 files only): the file's balance proof as checked for this account and computer, null when it is not good. */
/** The texts the server signed for this account and computer (`alles` gives them when they check out). */
export type Teksten = { versie: string; tot: string; teksten: Record<string, string> }
export type Echt = { codes: Code[]; licentie: Licentie | null; stand?: { saldo: number; tot: string; n: number } | null; teksten?: Teksten }
const leesTeksten = (x: unknown): Teksten | null => {
  if (!x || typeof x !== 'object') return null
  const o = x as { versie?: unknown; tot?: unknown; teksten?: unknown }
  if (typeof o.versie !== 'string' || typeof o.tot !== 'string' || !o.teksten || typeof o.teksten !== 'object' || Array.isArray(o.teksten)) return null
  const uit: Record<string, string> = {}
  for (const [k, v] of Object.entries(o.teksten)) {
    if (typeof v !== 'string') return null
    uit[k] = v
  }

  return { versie: o.versie, tot: o.tot, teksten: uit }
}
export const leesEchtUit = (stdout: string): Echt | null => {
  try {
    const o = JSON.parse(stdout.trim()) as { codes?: unknown; licentie?: unknown; stand?: { saldo?: unknown; tot?: unknown; n?: unknown } | null; teksten?: unknown } | null
    if (!o || !Array.isArray(o.codes)) return null
    const st = o.stand && getal(o.stand.saldo) && typeof o.stand.tot === 'string' && Number.isInteger(o.stand.n) ? { saldo: o.stand.saldo, tot: o.stand.tot, n: o.stand.n as number } : null
    const t = leesTeksten(o.teksten)

    return { codes: o.codes.filter(isCode), licentie: o.licentie && typeof o.licentie === 'object' ? leesLicentie(JSON.stringify(o.licentie)) : null, ...('stand' in o ? { stand: st } : {}), ...(t ? { teksten: t } : {}) }
  } catch {
    return null
  }
}
/** The credit as it counts: only the stored codes that were found signed, with their signed amounts. */
export const echtTegoed = (t: Tegoed, e: Echt, nu?: number): Tegoed => {
  // v2: the balance counts only as node found it signed for this account and computer (amount and time as signed), and not expired;
  // the codes are only shown
  if (t.v === 2) {
    const g = e.stand
    if (!t.stand || !g || g.n !== t.stand.n) {
      const { stand: _weg, ...rest } = t
      return rest
    }
    const stand = { ...t.stand, saldo: g.saldo, tot: g.tot }

    return { ...t, stand, verlopen: nu !== undefined && isVerlopen(stand, nu) }
  }
  const goed = new Map(e.codes.map(c => [c.id, c]))

  return { ...t, codes: t.codes.flatMap(c => (goed.has(c.id) ? [{ ...c, ...goed.get(c.id), bewijs: c.bewijs }] : [])) }
}
/** The line hooks/tegoed.mjs prints after tegoedstand, af, migreer or welkom on a v2 file: a new balance, or why not. */
export const leesStandUit = (stdout: string): StandUit | StandFout => {
  try {
    const o = JSON.parse(stdout.trim()) as Partial<StandUit> & { fout?: unknown; geen?: unknown; teVeel?: unknown; klaar?: unknown; wacht?: unknown }
    const st = o?.stand as Partial<StandUit['stand']> | undefined
    if (o && isStand(st) && typeof st.a === 'string') {
      const b = o.bijladen

      return {
        stand: { saldo: st.saldo, tot: st.tot, n: st.n, bewijs: st.bewijs, a: st.a },
        verrekend: getal(o.verrekend) && o.verrekend > 0 ? o.verrekend : 0,
        ...(Number.isInteger(o.vanN) ? { vanN: o.vanN } : {}),
        ...(Number.isInteger(o.computers) ? { computers: o.computers } : {}),
        ...leesOud(o),
        ...(typeof o.welkom === 'boolean' ? { welkom: o.welkom } : {}),
        ...leesRefVeld(o),
        ...(b && getal(b.bedrag) && getal(b.onder) && getal(b.maand) ? { bijladen: { bedrag: b.bedrag, onder: b.onder, maand: b.maand, aan: b.aan !== false } } : {}),
        ...(getal(o.af) ? { af: o.af } : {}),
      }
    }
    if (o && typeof o.fout === 'string') return { fout: o.fout, geen: o.geen === true, teVeel: o.teVeel === true, klaar: o.klaar === true, ...(getal(o.wacht) ? { wacht: o.wacht } : {}) }
  } catch {
    // below
  }

  return { fout: t('De server gaf geen antwoord over het tegoed.', 'The server gave no answer about the credit.'), geen: true, teVeel: false, klaar: false }
}
/**
 * Takes a new balance into the file. Only a newer proof (higher n) replaces the balance and settles `verrekend` off what was taken off
 * here: a repeated answer changes nothing twice. A balance of another account (the person signed in with another one) replaces it
 * all; what was taken off here for the old account and not yet sent is kept apart (with its n) and comes back when that account does:
 * hooks/tegoed.mjs then sends it under that n, so the server settles it once (until 0.61.2 it was dropped).
 */
export const pasStandToe = (t0: Tegoed, u: StandUit): Tegoed => {
  // without `oud` from the server everything is at 5%: an older `oud` here is dropped
  const { oud: _oud, ...t }: Tegoed = t0
  const ander = t.v !== 2 || t.account !== u.stand.a
  const isNieuwer = ander || !t.stand || u.stand.n > t.stand.n
  const naastHier = {
    ...(u.oud !== undefined ? { oud: u.oud } : {}),
    ...(u.computers !== undefined ? { computers: u.computers } : {}),
    ...(u.welkom !== undefined ? { welkom: u.welkom } : {}),
    ...(u.ref !== undefined ? { ref: u.ref } : {}),
    ...(u.verdiend !== undefined ? { verdiend: u.verdiend } : {}),
    ...(u.wacht !== undefined ? { wacht: u.wacht } : {}),
    ...(u.uitbetaalbaar !== undefined ? { uitbetaalbaar: u.uitbetaalbaar } : {}),
    ...(u.aanvraag !== undefined ? { aanvraag: u.aanvraag } : {}),
    ...(u.bijladen && t.bijladen ? { bijladen: { ...t.bijladen, ...u.bijladen } } : {}),
  }
  if (!isNieuwer) return { ...t, ...naastHier }
  const { a: _a, ...stand } = u.stand
  // `verrekend` belongs to the number the request was sent with (vanN): only the file that still holds that number takes it off
  const isVanHier = u.vanN === undefined || t.stand?.n === u.vanN
  const apart = { ...(t.apart ?? {}) }
  if (ander && t.v === 2 && t.account && t.stand && (t.lokaalAf ?? 0) > 0) apart[t.account] = { n: t.stand.n, lokaalAf: t.lokaalAf ?? 0 }
  const terug = ander ? apart[u.stand.a] : undefined
  delete apart[u.stand.a]
  // at most APART_MAX accounts: the one kept apart longest goes (see APART_MAX); after `terug`, so the account we return to is never the one dropped
  for (const k of Object.keys(apart).slice(0, Math.max(0, Object.keys(apart).length - APART_MAX))) delete apart[k]
  // back to an account with something kept apart: the request carried its n, so `verrekend` is of that amount
  const lokaalAf = terug ? (u.vanN === terug.n ? Math.max(0, r6(terug.lokaalAf - u.verrekend)) : terug.lokaalAf) : ander ? 0 : isVanHier ? Math.max(0, r6((t.lokaalAf ?? 0) - u.verrekend)) : (t.lokaalAf ?? 0)
  const { verlopen: _v, apart: _ap, ...rest } = t
  const n: Tegoed = { ...rest, v: 2, af: 0, account: u.stand.a, stand, lokaalAf, ...(Object.keys(apart).length ? { apart } : {}), ...naastHier }

  // more credit than before (a code, a top-up, the welcome): the 'used up' message may come again
  return saldo(n) > 0 && saldo(n) > saldo(t) ? { ...n, opGemeld: false } : n
}
/** A v1 file to v2 after its codes moved to the account: the codes stay for the overview (without their proofs), what was taken
 * off after the move was sent (`u.af`) stays as taken off here. */
export const naarV2 = (v1: Tegoed, u: StandUit): Tegoed => {
  const basis: Tegoed = {
    v: 2,
    codes: v1.codes.map(({ bewijs: _b, ...c }) => c),
    af: 0,
    opGemeld: false,
    lokaalAf: 0,
    ...(v1.perDag ? { perDag: v1.perDag } : {}),
    ...(v1.bijladen ? { bijladen: v1.bijladen } : {}),
    ...(v1.kostOpen ? { kostOpen: v1.kostOpen } : {}),
  }
  const n = pasStandToe(basis, u)

  return u.af !== undefined && v1.af > u.af ? { ...n, lokaalAf: r6((n.lokaalAf ?? 0) + v1.af - u.af) } : n
}
/** Time to send what was taken off here: v2, something to send, and from AF_DREMPEL or AF_WACHT after the last send (`laatst`, ms). */
/** Least time between two sends of one chat, also when AF_DREMPEL was reached: without it every turn sent again while the server still refused (429). */
export const AF_MIN = 60_000
/** `nietVoor`: until when the server said to wait after a refusal for being too soon (429 with wacht); nothing is sent before it.
 * `gelukt`: the last send the server took; it takes one per computer every AF_WACHT, so nothing goes before that (12 Dec: still 1113
 * refusals, as AF_DREMPEL sent again a minute after a send that had worked). */
export const moetAfsturen = (t: Tegoed, nu: number, laatst: number, nietVoor = 0, gelukt = 0) =>
  t.v === 2 && !!t.stand && (t.lokaalAf ?? 0) > 0 && nu >= nietVoor && nu - gelukt >= AF_WACHT && nu - laatst >= ((t.lokaalAf ?? 0) >= AF_DREMPEL ? AF_MIN : AF_WACHT)
