// The damage meter: does a part of the saver do harm? Two things are counted. How often the AI, after a shortening, looked into
// what was left out after all (LeanMap/schade.json, per day), and what each part came to in dollars over a week (the day book).
// A part that costs more than it brings for a whole week, or that is undone more often than not, switches itself off and says so.
import type { SpaarBoek } from './spaar'
import { dollar } from './geld'
import { t } from './taal'

export type SchadePost = { n: number; terug: number }
/** day (YYYY-MM-DD) -> part -> how many times it left something out, and how many of those the AI looked into the rest after all */
export type SchadeBoek = { v: 1; dag: Record<string, Record<string, SchadePost>> }
export const leegSchade = (): SchadeBoek => ({ v: 1, dag: {} })
export const isSchade = (o: unknown): o is SchadeBoek => {
  const b = o as Partial<SchadeBoek> | null

  return !!b && b.v === 1 && typeof b.dag === 'object' && b.dag !== null
}
export const boekSchade = (b: SchadeBoek, dag: string, onderdeel: string, n: number, terug: number): SchadeBoek => {
  if (!Number.isFinite(n) || !Number.isFinite(terug) || (n === 0 && terug === 0)) return b
  const d = b.dag[dag] ?? {}
  const o = d[onderdeel] ?? { n: 0, terug: 0 }

  return { v: 1, dag: { ...b.dag, [dag]: { ...d, [onderdeel]: { n: o.n + n, terug: o.terug + terug } } } }
}
export const voegSchade = (schijf: SchadeBoek, erbij: SchadeBoek): SchadeBoek => {
  let uit = schijf
  for (const [dag, r] of Object.entries(erbij.dag)) for (const [k, p] of Object.entries(r)) uit = boekSchade(uit, dag, k, p.n, p.terug)
  const dagen = Object.keys(uit.dag).sort().slice(-400)

  return { v: 1, dag: Object.fromEntries(dagen.map(d => [d, uit.dag[d] as Record<string, SchadePost>])) }
}
const dagenTussen = (van: string, tot: string) => Math.round((Date.parse(tot) - Date.parse(van)) / 864e5)
export type SchadeBeeld = { sinds: string; week: Record<string, SchadePost>; totaal: Record<string, SchadePost> }
export const schadeBeeld = (b: SchadeBoek, vandaag: string, na = ''): SchadeBeeld => {
  const dagen = Object.keys(b.dag)
    .filter(d => d <= vandaag && d > na)
    .sort()
  const x: SchadeBeeld = { sinds: dagen[0] ?? '', week: {}, totaal: {} }
  for (const d of dagen)
    for (const [k, p] of Object.entries(b.dag[d] ?? {}))
      for (const vak of [x.totaal, ...(dagenTussen(d, vandaag) < 7 ? [x.week] : [])]) {
        const o = (vak[k] ??= { n: 0, terug: 0 })
        o.n += p.n
        o.terug += p.terug
      }

  return x
}

/** The parts that can go off by themselves: switching them off takes their cost away. Not the short start: its costs are the
 * saver's own instructions, which stay. */
export const UITZETBAAR = ['kaart', 'kort', 'warm', 'beeld'] as const
export type Uitzetbaar = (typeof UITZETBAAR)[number]
/** LeanMap/vanzelf.json: what went off by itself (day and why), and the day a person put a part back on: its week starts again there. */
export type Vanzelf = { v: 1; uit: Record<string, { dag: string; reden: 'geld' | 'omzeild'; usd: number; n: number; terug: number; weg?: boolean }>; aan: Record<string, string> }
export const leegVanzelf = (): Vanzelf => ({ v: 1, uit: {}, aan: {} })
export const leesVanzelf = (tekst: string): Vanzelf => {
  try {
    const o = JSON.parse(tekst) as Partial<Vanzelf> | null
    if (o && o.v === 1 && typeof o.uit === 'object' && o.uit !== null && typeof o.aan === 'object' && o.aan !== null) return o as Vanzelf
  } catch {
    // no file or a broken one: nothing is off
  }

  return leegVanzelf()
}
/** A week that came to less than this many dollars is a loss; less than that is chance. */
export const DREMPEL_USD = -0.5
export const WEEK = 7
/** Undone more often than this, on at least MIN_KEER shortenings in the week: it leaves out what is needed. */
export const DREMPEL_TERUG = 0.5
export const MIN_KEER = 20
/** What a part came to in the last seven days, and since when it has been followed (after `na`). */
export const weekGeld = (b: SpaarBoek, onderdeel: string, vandaag: string, na = ''): { usd: number; eerste: string } => {
  let usd = 0
  let eerste = ''
  for (const d of Object.keys(b.dag).sort()) {
    if (d > vandaag || d <= na) continue
    for (const [k, p] of Object.entries(b.dag[d] ?? {})) {
      if (k.split('|')[0] !== onderdeel) continue
      if (eerste === '') eerste = d
      if (dagenTussen(d, vandaag) < WEEK) usd += p.usd
    }
  }

  return { usd, eerste }
}
/** Which parts have to go off now. Only one followed for a whole week (since it began, or since a person put it back on). */
export const moetUit = (spaar: SpaarBoek, schade: SchadeBoek, v: Vanzelf, vandaag: string): { onderdeel: Uitzetbaar; reden: 'geld' | 'omzeild'; usd: number; n: number; terug: number }[] => {
  const uit: ReturnType<typeof moetUit> = []
  for (const o of UITZETBAAR) {
    if (v.uit[o]) continue
    const na = v.aan[o] ?? ''
    const g = weekGeld(spaar, o, vandaag, na)
    const s = schadeBeeld(schade, vandaag, na)
    const w = s.week[o] ?? { n: 0, terug: 0 }
    const isWeekGevolgd = g.eerste !== '' && dagenTussen(g.eerste, vandaag) >= WEEK
    const isVaakTerug = s.sinds !== '' && dagenTussen(s.sinds, vandaag) >= WEEK && w.n >= MIN_KEER && w.terug / w.n > DREMPEL_TERUG
    if (isWeekGevolgd && g.usd < DREMPEL_USD) uit.push({ onderdeel: o, reden: 'geld', usd: g.usd, n: w.n, terug: w.terug })
    else if (isVaakTerug) uit.push({ onderdeel: o, reden: 'omzeild', usd: g.usd, n: w.n, terug: w.terug })
  }

  return uit
}
export const zetUit = (v: Vanzelf, dag: string, x: ReturnType<typeof moetUit>[number]): Vanzelf => ({ ...v, uit: { ...v.uit, [x.onderdeel]: { dag, reden: x.reden, usd: x.usd, n: x.n, terug: x.terug } } })
/** The warning in the pane shows for this many days after the part went off, unless it was dismissed earlier. */
export const MELD_DAGEN = 3
export const toonMelding = (x: Vanzelf['uit'][string] | undefined, dagNu: string) =>
  !!x && !x.weg && (Date.parse(dagNu) - Date.parse(x.dag)) / 864e5 < MELD_DAGEN
export const zetWeg = (v: Vanzelf, onderdeel: string): Vanzelf => {
  const x = v.uit[onderdeel]

  return x ? { ...v, uit: { ...v.uit, [onderdeel]: { ...x, weg: true } } } : v
}
export const zetWeerAan = (v: Vanzelf, onderdeel: string, dag: string): Vanzelf => {
  const { [onderdeel]: _weg, ...rest } = v.uit
  void _weg

  return { ...v, uit: rest, aan: { ...v.aan, [onderdeel]: dag } }
}
const NAAM: Record<string, string> = { kaart: 'De kaart bij lange bestanden', kort: 'Het inkorten van lange uitvoer', warm: 'Het warmhouden van de cache', beeld: 'Het lezen van bestanden als afbeelding' }
const NAAM_EN: Record<string, string> = { kaart: 'The map of long files', kort: 'Shortening long output', warm: 'Keeping the cache warm', beeld: 'Reading files as images' }
const pct = (terug: number, n: number) => (n > 0 ? Math.round((100 * terug) / n) : 0)
export const uitTekst = (onderdeel: string, x: { reden: 'geld' | 'omzeild'; usd: number; n: number; terug: number }) =>
  t(
    `${NAAM[onderdeel] ?? onderdeel} is vanzelf uitgezet: ${
      x.reden === 'geld' ? `het kostte in 7 dagen ${dollar(-x.usd)} meer dan het opleverde` : `de AI keek ${x.terug} van de ${x.n} keer (${pct(x.terug, x.n)}%) toch in wat was weggelaten`
    }.`,
    `${NAAM_EN[onderdeel] ?? onderdeel} switched itself off: ${
      x.reden === 'geld' ? `in 7 days it cost ${dollar(-x.usd)} more than it saved` : `${x.terug} of ${x.n} times (${pct(x.terug, x.n)}%) the AI looked into what was left out after all`
    }.`,
  )
/** One line for the settings page; '' while nothing has been counted. */
export const terugTekst = (p: SchadePost | undefined) =>
  !p || p.n === 0 ? '' : t(`${p.n} keer ingekort, ${p.terug} keer (${pct(p.terug, p.n)}%) keek de AI toch in de rest`, `shortened ${p.n} times, ${p.terug} times (${pct(p.terug, p.n)}%) the AI looked into the rest after all`)

