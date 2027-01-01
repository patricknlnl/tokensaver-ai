// What was really saved, per day and per part of the saver, and what that is worth in the money the person actually pays:
// per token on the API, a share of the subscription's price on a subscription.
import { isKoud, isUur, prijs } from './geld'
import type { Verbruik } from './geld'
import type { Bron } from './instel'
import { t } from './taal'

/** One part's counters in one chat: tokens left out (without the saver minus with it) at the last request, and what is still left out per loop. */
export type Deel = { vorigeIn: number; vorigeUit: number; open: Record<string, number> }
export const leegDeel = (nuIn = 0, nuUit = 0): Deel => ({ vorigeIn: nuIn, vorigeUit: nuUit, open: {} })
const getal = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)
export const isDeel = (x: unknown): x is Deel => {
  if (!x || typeof x !== 'object') return false
  const d = x as Record<string, unknown>
  const o = d.open as Record<string, unknown> | null

  return getal(d.vorigeIn) && getal(d.vorigeUit) && !!o && typeof o === 'object' && !Array.isArray(o) && Object.values(o).every(getal)
}
// The same sum as `stap` in geld.ts, for one part alone: what was left out since the previous request would have been written to the cache
// in this one, what was left out before would have been read from it again (written again when the cache was cold), and output left
// out at the output price.
export const deelStap = (d: Deel, draad: string, u: Verbruik, nuIn: number, nuUit: number): { deel: Deel; usd: number; tokens: number } => {
  const dIn = nuIn - d.vorigeIn
  const dUit = nuUit - d.vorigeUit
  const stond = d.open[draad] ?? 0
  const deel: Deel = { vorigeIn: nuIn, vorigeUit: nuUit, open: { ...d.open, [draad]: stond + dIn } }
  const p = prijs(u.model, u.input_tokens + u.cache_read_input_tokens + u.cache_creation_input_tokens)
  if (!p) return { deel, usd: 0, tokens: 0 }

  const koud = isKoud(u)

  return { deel, usd: ((dIn + (koud ? stond : 0)) * p[0] * (isUur(u, draad) ? 2 : 1.25) + (koud ? 0 : stond) * p[1] + dUit * p[2]) / 1e6, tokens: dIn + dUit }
}
export const deelSamengevat = (d: Deel, draad: string): Deel => ({ ...d, open: { ...d.open, [draad]: 0 } })

/** Characters a token in the text a loop starts with (tool descriptions, the engine's notes): the figure the start counter has always used. */
export const START_TEKENS = 2.05 / 0.73
/** One loop's tool list as the saver changed it, from tool.offer 'list': the tools it hid there (`weg`), the tools offered (`aan`), and
 * those of the saver's waiting tools that a ToolSearch loaded into this thread (`geladen`: there in full until a compaction).
 * `rondes`: ToolSearch calls not charged yet that loaded only tools the saver alone had put behind ToolSearch, each an extra request.
 * `geboekt`: the most tokens the list left out so far, booked once in the day book (its dollars are booked with every request). */
export type Lijst = { weg: Set<string>; aan: Set<string>; geladen: Set<string>; isVork: boolean; rondes: number; geboekt: number }
export const leegLijst = (isVork = false): Lijst => ({ weg: new Set(), aan: new Set(), geladen: new Set(), isVork, rondes: 0, geboekt: 0 })
// A tool behind ToolSearch is one line in the list of waiting tools: its name and a line end.
const regel = (tool: string) => tool.length + 1
/** ToolSearch's own description when it was never described here: on the high side, so what it costs is not counted too low. */
export const TOOLSEARCH_TEKENS = 3000
/** How many characters shorter a loop's tool list is than it would be without the saver, in each request; below 0 when it is longer.
 * Only descriptions are counted (a tool's schema is not known here), so what a hidden or waiting tool saves comes out low.
 * `isLijstNu`: the saver's placement and descriptions hold in this loop: a subagent's own list, or the main chat's (and a fork's) once it is the short one. */
export const lijstTekens = (l: Lijst, maat: ReadonlyMap<string, number>, ons: ReadonlySet<string>, motor: ReadonlySet<string>, korter: ReadonlyMap<string, number>, isLijstNu: boolean) => {
  let n = 0
  // hidden: its whole description, or only its line in the waiting list where the engine itself puts it behind ToolSearch
  for (const t of l.weg) n += motor.has(t) ? regel(t) : (maat.get(t) ?? 0)
  if (!isLijstNu) return n
  for (const t of l.aan) {
    if (ons.has(t) && !l.geladen.has(t)) n += Math.max(0, (maat.get(t) ?? 0) - regel(t))
    n += korter.get(t) ?? 0
  }
  // ToolSearch is listed only while a tool waits behind it: its description counts where the saver alone makes the difference
  const zonder = [...l.aan, ...l.weg].some(t => motor.has(t))
  const met = [...l.aan].some(t => motor.has(t) || ons.has(t))
  if (met && !zonder) n -= maat.get('ToolSearch') ?? TOOLSEARCH_TEKENS
  if (zonder && !met) n += maat.get('ToolSearch') ?? 0

  return n
}
/** What `tokens` left out of a loop's tool list are worth in one request. The list comes first in a request, so it was read from the cache
 * whenever anything was; written when nothing was read; plain input in a request without the cache. */
export const lijstStap = (tokens: number, u: Verbruik, draad: string) => {
  const p = prijs(u.model, u.input_tokens + u.cache_read_input_tokens + u.cache_creation_input_tokens)
  if (!p || tokens === 0) return 0
  const per = u.cache_read_input_tokens > 0 ? p[1] : u.cache_creation_input_tokens > 0 ? p[0] * (isUur(u, draad) ? 2 : 1.25) : p[0]

  return (tokens * per) / 1e6
}
/** Output of the extra request a ToolSearch call makes: on the high side, so its cost is not counted too low. */
export const RONDE_UIT = 200
/** One extra request at this point of a loop: its whole context read from the cache once more, and a short answer. */
export const rondeKost = (u: Verbruik) => {
  const ctx = u.input_tokens + u.cache_read_input_tokens + u.cache_creation_input_tokens
  const p = prijs(u.model, ctx)

  return p ? (ctx * p[1] + RONDE_UIT * p[2]) / 1e6 : 0
}

/** Where each part keeps its counter, under the data folder; the chat's own file has `-<chat>` behind it. */
export const TELLERS: readonly (readonly [string, string])[] = [
  ['kaart', 'LeanMap/counter'],
  ['browser', 'LeanBrowser/counter'],
  ['kort', 'LeanMap/kort'],
  ['begin', 'LeanMap/vast'],
  ['start', 'LeanMap/start'],
  ['beeld', 'LeanMap/beeld-tel'],
]
export const ONDERDELEN: readonly (readonly [string, string])[] = [
  ['kaart', 'Kaart bij lange bestanden'],
  ['browser', 'Zuinige browser'],
  ['kort', 'Lange uitvoer ingekort'],
  ['start', 'Korter begin van chat en hulpagent'],
  ['beeld', 'Bestand als afbeelding gelezen (proef)'],
  ['begin', 'Eigen aanwijzingen van tokensaver (kosten)'],
  ['warm', 'Cache warmgehouden door een pauze'],
  ['pauze', 'Samengevat vlak voor een lange pauze'],
  ['venster', 'Eerder samengevat (berekend)'],
  ['eerder', 'Eerder bespaard, niet per onderdeel'],
]
/** A lower thinking level is not counted but estimated: its dollars stay out of every total. */
export const GESCHAT = 'denk'
/** A subagent the AI itself asked on a cheaper model than the main chat's: what the same tokens had cost on the main chat's model. Estimated too:
 * whether it would have asked the dear model without the saver's instruction is not known. */
export const GESCHAT_ZELF = 'zelf'
/** What subagents on a cheaper model would have cost on Fable while the main chat ran on Fable: the use that left the Fable budget.
 * Calculated (the same tokens at Fable's prices), never in a total: on Fable they would not have written the same tokens. */
export const GESCHAT_FABLE = 'fable'
/** Subagents on a cheaper model the person chose (the 'hulpmodel' setting): the same tokens at the main chat's price minus what they
 * cost. Counted per request, but a setting anyone can choose without the saver: shown apart like the lower thinking level, in no
 * total and not in the share. Books written before 7-12-2026 hold it as the part 'model' too: read the same way, so it moves apart. */
export const GESCHAT_MODEL = 'model'
const SCHATTINGEN = new Set([GESCHAT, GESCHAT_ZELF, GESCHAT_FABLE, GESCHAT_MODEL])
/** Every limit window the server reports, by a name a person reads; a kind not known is shown as it is. */
export const limietNaam = (kind: string) => {
  const model = /fable|mythos|opus|sonnet|haiku/i.exec(kind)?.[0]
  const duur = /five_hour/.test(kind) ? t('5 uur', '5 hours') : /seven_day|weekly/.test(kind) ? t('7 dagen', '7 days') : /spend/.test(kind) ? t('bestedingslimiet', 'spending limit') : ''

  if (!duur) return kind

  return model ? `${duur} ${model.charAt(0).toUpperCase()}${model.slice(1).toLowerCase()}` : duur
}
export type Limiet = { pct: number; resetsAt: string; t: string }
/** LeanMap/limieten.json: the last reading of every window, and per window the highest percentage seen in each reset period (the last 12). */
export type Limieten = { v: 1; nu: Record<string, Limiet>; top: Record<string, Record<string, number>> }
export const leegLimieten = (): Limieten => ({ v: 1, nu: {}, top: {} })
export const leesLimieten = (tekst: string): Limieten => {
  try {
    const o = JSON.parse(tekst) as Partial<Limieten> | null
    if (o && o.v === 1 && typeof o.nu === 'object' && o.nu !== null && typeof o.top === 'object' && o.top !== null) return o as Limieten
  } catch {
    // first time
  }

  return leegLimieten()
}
export const boekLimieten = (l: Limieten, lijst: readonly { kind: string; percentUsed: number; resetsAt?: string }[], t: string): Limieten => {
  const uit: Limieten = { v: 1, nu: { ...l.nu }, top: { ...l.top } }
  for (const x of lijst) {
    if (typeof x.kind !== 'string' || !Number.isFinite(x.percentUsed)) continue
    const r = x.resetsAt ?? ''
    uit.nu[x.kind] = { pct: x.percentUsed, resetsAt: r, t }
    const top = { ...(uit.top[x.kind] ?? {}) }
    top[r] = Math.max(top[r] ?? 0, x.percentUsed)
    uit.top[x.kind] = Object.fromEntries(Object.entries(top).sort().slice(-12))
  }

  return uit
}
// Low gave 37% fewer output tokens than high (trial of 2 Dec 2026): what went out at low is 63% of what high would have written.
export const GESCHAT_DENK = 0.37 / 0.63

export type SpaarPost = { usd: number; tokens: number }
/** day (YYYY-MM-DD) -> "part|abo", "part|api" or "part|" -> dollars at API list price and tokens */
export type SpaarBoek = { v: 1; dag: Record<string, Record<string, SpaarPost>> }
export const leegSpaar = (): SpaarBoek => ({ v: 1, dag: {} })
export const isSpaar = (o: unknown): o is SpaarBoek => {
  const b = o as Partial<SpaarBoek> | null

  if (!b || b.v !== 1 || typeof b.dag !== 'object' || b.dag === null || Array.isArray(b.dag)) return false
  // every post two finite numbers of a sane size: a damaged book is not shown as '05', null or Infinity
  return Object.values(b.dag).every(
    d => !!d && typeof d === 'object' && !Array.isArray(d) && Object.values(d).every(p => !!p && getal((p as SpaarPost).usd) && getal((p as SpaarPost).tokens) && Math.abs((p as SpaarPost).usd) < 1e9 && Math.abs((p as SpaarPost).tokens) < 1e15),
  )
}
/** A book with damaged posts keeps its good posts: one bad post must not stop the book from being read and written for good. */
export const schoonSpaar = (o: unknown): SpaarBoek | null => {
  if (isSpaar(o)) return o
  const b = o as Partial<SpaarBoek> | null

  if (!b || b.v !== 1 || typeof b.dag !== 'object' || b.dag === null || Array.isArray(b.dag)) return null
  const dag: SpaarBoek['dag'] = {}
  for (const [d, posten] of Object.entries(b.dag)) {
    if (!posten || typeof posten !== 'object' || Array.isArray(posten)) continue
    const goed = Object.entries(posten).filter(([, p]) => isSpaar({ v: 1, dag: { x: { y: p } } }))
    if (goed.length) dag[d] = Object.fromEntries(goed)
  }

  return { v: 1, dag }
}
/** An old file with a measurement below the lowest rate keeps its price settings; only the measurement starts again. */
export const herstelAbo = (o: unknown): unknown => {
  const a = o as { usdPerPct?: unknown } | null

  return a && typeof a === 'object' && getal(a.usdPerPct) && a.usdPerPct !== 0 && a.usdPerPct < MIN_USD_PER_PCT ? { ...a, usdPerPct: 0 } : o
}
export const boekSpaar = (b: SpaarBoek, dag: string, onderdeel: string, bron: Bron, usd: number, tokens: number): SpaarBoek => {
  if (!Number.isFinite(usd) || !Number.isFinite(tokens) || (usd === 0 && tokens === 0)) return b
  const k = `${onderdeel}|${bron}`
  const d = b.dag[dag] ?? {}
  const o = d[k] ?? { usd: 0, tokens: 0 }

  return { v: 1, dag: { ...b.dag, [dag]: { ...d, [k]: { usd: o.usd + usd, tokens: o.tokens + tokens } } } }
}
export const voegSpaar = (schijf: SpaarBoek, erbij: SpaarBoek): SpaarBoek => {
  let uit = schijf
  for (const [dag, r] of Object.entries(erbij.dag))
    for (const [k, p] of Object.entries(r)) {
      const [onderdeel = '', bron = ''] = k.split('|')
      uit = boekSpaar(uit, dag, onderdeel, bron as Bron, p.usd, p.tokens)
    }
  const dagen = Object.keys(uit.dag).sort().slice(-400)

  return { v: 1, dag: Object.fromEntries(dagen.map(d => [d, uit.dag[d] as Record<string, SpaarPost>])) }
}

/** The book from one day on (YYYY-MM-DD): for a table that sits beside a look-back over the same days. No day given: the whole book. */
export const spaarVanaf = (b: SpaarBoek, dag: string): SpaarBoek => (dag ? { v: 1, dag: Object.fromEntries(Object.entries(b.dag).filter(([d]) => d >= dag)) } : b)
/** Counted savings of a period at API list price, split by where the requests were paid from; `geschat` is apart. */
export type Herkomst = { api: number; abo: number; onbekend: number }
// `eigen` is what the saver itself left out (kaart, browser, long output, short start); `instelling` what a limit the person
// chose made cheaper (subagents on a cheaper model): the person's own choice, not the saver's work.
export type Tijdvak = { api: number; abo: number; onbekend: number; geschat: number; schatting: Record<string, number>; onderdeel: Record<string, number>; tokens: number; eigen: Herkomst; instelling: Herkomst }
// empty since 7-12-2026: the cheaper subagent model is shown apart (GESCHAT_MODEL); kept so `instelling` stays 0 in every total
export const INSTELLING = new Set<string>()
export type SpaarBeeld = { sinds: string; vandaag: Tijdvak; week: Tijdvak; totaal: Tijdvak }
const leegVak = (): Tijdvak => ({ api: 0, abo: 0, onbekend: 0, geschat: 0, schatting: {}, onderdeel: {}, tokens: 0, eigen: { api: 0, abo: 0, onbekend: 0 }, instelling: { api: 0, abo: 0, onbekend: 0 } })
export const spaarBeeld = (b: SpaarBoek, vandaag: string): SpaarBeeld => {
  const dagen = Object.keys(b.dag)
    .filter(d => d <= vandaag)
    .sort()
  const week = new Set(dagen.filter(d => (Date.parse(vandaag) - Date.parse(d)) / 864e5 < 7))
  const x: SpaarBeeld = { sinds: dagen[0] ?? '', vandaag: leegVak(), week: leegVak(), totaal: leegVak() }
  for (const d of dagen)
    for (const [k, p] of Object.entries(b.dag[d] ?? {})) {
      const [onderdeel = '', bron = ''] = k.split('|')
      for (const vak of [x.totaal, ...(week.has(d) ? [x.week] : []), ...(d === vandaag ? [x.vandaag] : [])]) {
        if (SCHATTINGEN.has(onderdeel)) {
          vak.geschat += p.usd
          vak.schatting[onderdeel] = (vak.schatting[onderdeel] ?? 0) + p.usd
          continue
        }
        const soort = bron === 'api' ? 'api' : bron === 'abo' ? 'abo' : 'onbekend'
        vak[soort] += p.usd
        vak[INSTELLING.has(onderdeel) ? 'instelling' : 'eigen'][soort] += p.usd
        vak.onderdeel[onderdeel] = (vak.onderdeel[onderdeel] ?? 0) + p.usd
        vak.tokens += p.tokens
      }
    }

  return x
}

// A subscription is a fixed price for an amount of use, shown as a percentage of a weekly limit. The plugin measures how many
// dollars of API value make one percent of that limit (from the percentage the server reports and its own count of the use),
// so a saving can be told as a share of the limit and of the price really paid.
export type Abo = { v: 1; prijsMaand: number; isEigenPrijs: boolean; venster: string; p0: number; u0: number; p1: number; u1: number; usdPerPct: number }
export const leegAbo = (prijsMaand = 0): Abo => ({ v: 1, prijsMaand, isEigenPrijs: false, venster: '', p0: 0, u0: 0, p1: 0, u1: 0, usdPerPct: 0 })
export const isAbo = (o: unknown): o is Abo => {
  const a = o as Partial<Abo> | null

  // dollars per percent: 0 (not measured yet) or at least a cent; a tiny or negative one would make the share endless
  return !!a && a.v === 1 && [a.prijsMaand, a.p0, a.u0, a.p1, a.u1, a.usdPerPct].every(Number.isFinite) && typeof a.venster === 'string' && (a.usdPerPct === 0 || (a.usdPerPct as number) >= MIN_USD_PER_PCT)
}
/** Monthly list price in dollars by the plan's name; 0 when not known (the person can give their own). Ultra is the new name of Max 20x. */
export const standaardPrijs = (plan: string) => (/max 20x|^ultra/i.test(plan) ? 200 : /max 5x/i.test(plan) ? 100 : /^max/i.test(plan) ? 100 : /^pro/i.test(plan) ? 20 : 0)
/** The lowest price of a paid plan (Pro): what a paid plan without a known price is counted as (the owner's choice, 22 Dec 2026). */
export const LAAGSTE_PRIJS = 20
/** The price the credit is charged with. `isAangenomen`: it is an assumption, and the panel has to say so. Free pays nothing. */
export const planPrijs = (plan: string): { prijs: number; isAangenomen: boolean } => {
  const prijs = standaardPrijs(plan)

  return prijs > 0 || /^free/i.test(plan) ? { prijs, isAangenomen: false } : { prijs: LAAGSTE_PRIJS, isAangenomen: true }
}
/** What the login record says of the plan: the kind of login, the organization's type and tier, and the name the server shows. */
export type Login = { soort: string; type: string; tier: string; naam: string }
/** The plan's name as the plugin uses it ('Max 20x', 'Pro', 'Team'); '' when the login record does not say. */
export const planNaam = (l: Login) => {
  const t = l.type.replace(/^claude_/, '')

  return [t ? t.charAt(0).toUpperCase() + t.slice(1) : '', /(\d+x)$/.exec(l.tier)?.[1] ?? ''].filter(Boolean).join(' ')
}
/**
 * The report of the plan a chat runs on: the names the server gives a plan, never who. A plan without a price here, or a login that
 * does not tell, counts as an error, so the owner hears of it. An own tier or name of a company (Enterprise) could name that company: left out.
 */
export const aboMelding = (bron: Bron, l: Login): { t: 'fout' | 'actie'; soort: string; regel?: string } => {
  const kaal = (x: string) => x.replace(/[^A-Za-z0-9_. +-]/g, '').trim().slice(0, 24)
  const soort = kaal(l.soort) || 'none'
  if (bron === 'api') return { t: 'actie', soort: `api ${soort}` }
  if (bron === '') return { t: 'fout', soort: `unknown login ${soort}`, regel: 'subscription or API could not be told' }
  const tier = /^default_[a-z0-9_]+$/.test(l.tier) ? kaal(l.tier.replace(/^default_/, '')) : l.tier ? 'other tier' : 'no tier'
  const naam = /enterprise/i.test(l.type) ? '' : kaal(l.naam)
  const plan = l.type ? [kaal(l.type), tier, naam].filter(Boolean).join(' ') : `no plan name, login ${soort}`

  return standaardPrijs(planNaam(l)) > 0 ? { t: 'actie', soort: plan } : { t: 'fout', soort: plan, regel: 'no price known for this plan, counted as the lowest' }
}
export const MIN_PUNTEN = 3
// Another chat's bookings of the last seconds are not in the file yet: a count at most this much lower is no reading.
export const NOG_ONDERWEG = 5
// `pct` is the weekly limit's percentage used now, `usd` the API value this machine has counted on the subscription so far.
// A new window starts the measurement again; the last good rate stays. Every chat reports the percentage of its own last
// answer, so one that sat still gives an older, lower one, or the window before: no reading. Until 0.61.39 that started
// the measurement again there, the next real percentage then came with hardly any dollars, and too much credit was taken.
export const ijk = (a: Abo, venster: string, pct: number, usd: number): Abo => {
  if (!Number.isFinite(pct) || !Number.isFinite(usd) || venster < a.venster) return a
  if (venster !== a.venster) return { ...a, venster, p0: pct, u0: usd, p1: pct, u1: usd }
  // the limit is full: work goes on as extra use, so the dollars rise and the percentage no longer does
  if (pct >= 100 && a.p1 >= 100) return a
  const minder = a.u1 - usd
  if (pct < a.p1 || (minder > 0 && minder <= NOG_ONDERWEG)) return a
  // old days left the book: the start of the measurement goes down with it
  const u0 = minder > 0 ? a.u0 - minder : a.u0
  const nu = { ...a, u0, p1: pct, u1: usd }

  return pct - a.p0 >= MIN_PUNTEN && usd > u0 ? { ...nu, usdPerPct: (usd - u0) / (pct - a.p0) } : nu
}
export const perWeek = (prijsMaand: number) => (prijsMaand * 12) / 52
export const MIN_USD_PER_PCT = 0.01
/**
 * The least one percent of the weekly limit is worth, in API dollars per dollar of the monthly price. The percentage is of the whole
 * Claude account, the dollars are of this computer only: with work on a second computer, claude.ai or a phone the measurement comes
 * out too low, and too much credit would be taken. Clean measurements on Max 20x ($200) gave $13.2 to $14.5 per percent (Dec 2026);
 * the weekly usage of Pro, Max and Ultra goes up with the price (1, 5 and 10 times, claude.com/pricing, 14 Dec 2026).
 */
export const BODEM_PER_DOLLAR = 0.065
/** API dollars per percent of the weekly limit, as used for the conversion: what was measured, never below the floor; 0 while not measured. */
export const perProcent = (a: Abo) => (a.usdPerPct >= MIN_USD_PER_PCT ? Math.max(a.usdPerPct, a.prijsMaand * BODEM_PER_DOLLAR) : 0)
/** What a saving of `usdApi` (API value) is on this subscription: percent of the weekly limit and dollars of the price paid; null while not measured. */
export const aboWaarde = (a: Abo, usdApi: number): { pct: number; geld: number } | null => {
  const per = perProcent(a)
  if (!(per > 0) || !(a.prijsMaand > 0)) return null
  const pct = usdApi / per

  return { pct, geld: (pct / 100) * perWeek(a.prijsMaand) }
}
// 5% of the counted saving: the rate the owner chose for people who pay per token (3 Dec 2026).
export const AANDEEL = 0.05
// 10%: the rate for credit bought from the switch on (server tarief10). Credit from before the switch stays at AANDEEL (tegoed.ts afrekening).
export const AANDEEL_NIEUW = 0.1
/** The amount a share is taken of: really paid less on the API, plus the subscription's share where it could be measured. Below nought when it cost more than it saved: the settlement carries that on. */
export const grondslag = (vak: Herkomst, a: Abo): { bedrag: number; isAboGemeten: boolean } => {
  const w = vak.abo !== 0 ? aboWaarde(a, vak.abo) : { pct: 0, geld: 0 }

  return { bedrag: vak.api + (w?.geld ?? 0), isAboGemeten: w !== null }
}
/** What a person who pays per token owes over a period: the share of what the saver itself left out and was paid per token.
 * Never of a cheaper model for subagents (the person's own setting), never of an estimate, never of use on a subscription. */
export const aandeelApi = (t: Tijdvak) => Math.max(0, t.eigen.api) * AANDEEL
/** Estimated, never counted: what a request sent at low instead of high or above saved in output dollars. */
export const denkGeschat = (u: Verbruik): number => {
  const p = prijs(u.model, u.input_tokens + u.cache_read_input_tokens + u.cache_creation_input_tokens)

  return p ? ((u.output_tokens * p[2]) / 1e6) * GESCHAT_DENK : 0
}
