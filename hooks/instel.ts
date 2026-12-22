// The settings page: what was really used per day (counted by the plugin itself, from each answered request),
// what each setting would have saved on that use (calculated, never measured), and the question put to a model for advice.
import { dollar, prijs } from './geld'
import type { Verbruik } from './geld'
import { LAAGSTE_PRIJS } from './spaar'
import { t } from './taal'
import { waarde } from './tabel'

/** Tokens and dollars of one model on one day, main chat ('hoofd') or subagents ('hulp'). */
// `s1` is the part of `schrijf` written for one hour (twice the input price, the rest 1.25 times). `uitUsd` is the output's share of `usd`,
// `uitHoog` the part of that sent at thinking level high or above, `uitBekend` the part whose level is known at all.
export type Post = { n: number; lees: number; schrijf: number; inn: number; uit: number; usd: number; s1?: number; t1?: number; uitUsd?: number; uitHoog?: number; uitBekend?: number }
/** Where a request was paid from: a subscription ('abo': counts against limits, no dollars), per token ('api'), or not known (''). */
export type Bron = 'abo' | 'api' | ''
/** day (YYYY-MM-DD) -> "hoofd|model", "hulp|model", or with the source behind it ("hulp|model|abo") -> Post */
export type Boek = { v: 1; dag: Record<string, Record<string, Post>> }
export const leegBoek = (): Boek => ({ v: 1, dag: {} })
export const isBoek = (o: unknown): o is Boek => {
  const b = o as Partial<Boek> | null

  return !!b && b.v === 1 && typeof b.dag === 'object' && b.dag !== null
}
const NUL = (): Post => ({ n: 0, lees: 0, schrijf: 0, inn: 0, uit: 0, usd: 0 })
const kaal = (model: string) => model.replace(/-\d{8}$/, '')
// A cache write costs 1.25 times the input price (the 1-hour kind 2 times); the plugin only knows the split when the request gives it.
const kosten = (model: string, lees: number, schrijf: number, inn: number, uit: number, schrijf1 = 0) => {
  const p = prijs(model, lees + schrijf + inn)

  return p ? (lees * p[1] + (schrijf - schrijf1) * p[0] * 1.25 + schrijf1 * p[0] * 2 + inn * p[0] + uit * p[2]) / 1e6 : 0
}
const HOOG = new Set(['high', 'xhigh', 'max'])
/** `denk` is the thinking level the request really went out with: a level's name, or anything else when it is not known. */
export const telOp = (b: Boek, dag: string, isHulp: boolean, u: Verbruik, bron: Bron = '', denk: unknown = undefined): Boek => {
  const sleutel = `${isHulp ? 'hulp' : 'hoofd'}|${kaal(u.model)}${bron ? `|${bron}` : ''}`
  const d = { ...(b.dag[dag] ?? {}) }
  const p = { ...(d[sleutel] ?? NUL()) }
  p.n += 1
  p.lees += u.cache_read_input_tokens
  p.schrijf += u.cache_creation_input_tokens
  p.inn += u.input_tokens
  p.uit += u.output_tokens
  p.usd += kosten(u.model, u.cache_read_input_tokens, u.cache_creation_input_tokens, u.input_tokens, u.output_tokens, u.ephemeral_1h_input_tokens ?? 0)
  p.s1 = (p.s1 ?? 0) + (u.ephemeral_1h_input_tokens ?? 0)
  p.t1 = (p.t1 ?? 0) + ((u.ephemeral_1h_input_tokens ?? 0) * (prijs(u.model, u.cache_read_input_tokens + u.cache_creation_input_tokens + u.input_tokens)?.[0] ?? 0) * 0.75) / 1e6
  const uitUsd = kosten(u.model, u.cache_read_input_tokens + u.cache_creation_input_tokens + u.input_tokens, 0, 0, u.output_tokens) - kosten(u.model, u.cache_read_input_tokens + u.cache_creation_input_tokens + u.input_tokens, 0, 0, 0)
  p.uitUsd = (p.uitUsd ?? 0) + uitUsd
  if (typeof denk === 'string' && denk in { low: 1, medium: 1, high: 1, xhigh: 1, max: 1 }) {
    p.uitBekend = (p.uitBekend ?? 0) + uitUsd
    if (HOOG.has(denk)) p.uitHoog = (p.uitHoog ?? 0) + uitUsd
  }
  d[sleutel] = p

  return { v: 1, dag: { ...b.dag, [dag]: d } }
}
/** Adds what one chat counted since its last save to what is on disk, and keeps the last 30 days. */
export const voegSamen = (schijf: Boek, erbij: Boek): Boek => {
  const dag: Record<string, Record<string, Post>> = {}
  for (const d of [...new Set([...Object.keys(schijf.dag), ...Object.keys(erbij.dag)])].sort().slice(-30)) {
    const uit: Record<string, Post> = { ...(schijf.dag[d] ?? {}) }
    for (const [k, p] of Object.entries(erbij.dag[d] ?? {})) {
      const o = uit[k] ?? NUL()
      uit[k] = { n: o.n + p.n, lees: o.lees + p.lees, schrijf: o.schrijf + p.schrijf, inn: o.inn + p.inn, uit: o.uit + p.uit, usd: o.usd + p.usd }
      for (const veld of ['s1', 't1', 'uitUsd', 'uitHoog', 'uitBekend'] as const) if (o[veld] !== undefined || p[veld] !== undefined) (uit[k] as Post)[veld] = (o[veld] ?? 0) + (p[veld] ?? 0)
    }
    dag[d] = uit
  }

  return { v: 1, dag }
}

export type Beeld = {
  dagen: number
  vanaf: string
  usd: number
  hoofdUsd: number
  hulpUsd: number
  /** The main chat per model: requests and dollars. */
  hoofdModel: Record<string, { n: number; usd: number }>
  /** Calculated, same tokens at two prices: what main-chat requests below Fable would have cost more on Fable, and what those on Fable would have cost less on Opus. */
  hoofdNietFable: number
  hoofdAlsOpus: number
  /** The same dollars split by where they were paid from; on a subscription they are the value at API prices, not a charge. */
  aboUsd: number
  apiUsd: number
  /** Every model seen in these days, for the price list. */
  modellen: string[]
  /** Output dollars of subagents: what a lower thinking level works on. */
  hulpUitUsd: number
  /** Of `hulpUitUsd`: sent at thinking level high or above, and with no level known (older counts). */
  hulpUitHoog: number
  hulpUitOnbekend: number
  /** Subagent dollars per model. */
  hulpModel: Record<string, number>
  /** Calculated: what the subagents of these days would have cost less with this limit, in dollars. */
  alsSonnet: number
  alsOpus: number
  alsLaag: number
}
// Measured on 4 kinds of short tasks on Sonnet (2 Dec 2026): thinking level low against high gave 37% fewer output tokens.
export const MINDER_UITVOER_LAAG = waarde<number>('MINDER_UITVOER_LAAG')
const rang = (model: string) => waarde<number>('RANG', model)
const GOEDKOPER: Record<string, string> = { sonnet: 'claude-sonnet-5-6', opus: 'claude-opus-5-6' }
export const beeld = (b: Boek, vandaag: string, dagen = 7): Beeld => {
  const lijst = Object.keys(b.dag)
    .filter(d => d <= vandaag)
    .sort()
    .slice(-dagen)
  const x: Beeld = { dagen: lijst.length, vanaf: lijst[0] ?? '', usd: 0, hoofdUsd: 0, hulpUsd: 0, hoofdModel: {}, hoofdNietFable: 0, hoofdAlsOpus: 0, aboUsd: 0, apiUsd: 0, modellen: [], hulpUitUsd: 0, hulpUitHoog: 0, hulpUitOnbekend: 0, hulpModel: {}, alsSonnet: 0, alsOpus: 0, alsLaag: 0 }
  for (const d of lijst)
    for (const [k, p] of Object.entries(b.dag[d] ?? {})) {
      const [wie, model = '', bron = ''] = k.split('|')
      x.usd += p.usd
      if (bron === 'abo') x.aboUsd += p.usd
      if (bron === 'api') x.apiUsd += p.usd
      if (!x.modellen.includes(model)) x.modellen.push(model)
      if (wie !== 'hulp') {
        x.hoofdUsd += p.usd
        const h = (x.hoofdModel[model] ??= { n: 0, usd: 0 })
        h.n += p.n
        h.usd += p.usd
        if (rang(model) > 0 && rang(model) < 4) x.hoofdNietFable += Math.max(0, kosten('claude-fable-5-2', p.lees, p.schrijf, p.inn, p.uit, p.s1 ?? 0) - p.usd)
        if (rang(model) === 4) x.hoofdAlsOpus += Math.max(0, p.usd - kosten('claude-opus-5-6', p.lees, p.schrijf, p.inn, p.uit, p.s1 ?? 0))
        continue
      }
      x.hulpUsd += p.usd
      x.hulpModel[model] = (x.hulpModel[model] ?? 0) + p.usd
      const pr = prijs(model, p.n ? (p.lees + p.schrijf + p.inn) / p.n : 0)
      const uitUsd = p.uitUsd ?? (pr ? (p.uit * pr[2]) / 1e6 : 0)
      x.hulpUitUsd += uitUsd
      x.hulpUitHoog += p.uitHoog ?? 0
      x.hulpUitOnbekend += Math.max(0, uitUsd - (p.uitBekend ?? 0))
      for (const grens of ['sonnet', 'opus'] as const) {
        if (rang(model) <= rang(grens)) continue
        const dan = kosten(GOEDKOPER[grens] as string, p.lees, p.schrijf, p.inn, p.uit, p.s1 ?? 0)
        if (grens === 'sonnet') x.alsSonnet += Math.max(0, p.usd - dan)
        else x.alsOpus += Math.max(0, p.usd - dan)
      }
    }
  // Only what really went out at high or above: that is what the trial compared with low. Medium, low and unknown get nothing.
  x.alsLaag = x.hulpUitHoog * MINDER_UITVOER_LAAG

  return x
}

export type Keuze = { hulpmodel: '' | 'opus' | 'sonnet'; hulpdenken: '' | 'medium' | 'low' }
export type Advies = Keuze & { uitleg: string }
export const SCHEMA = {
  type: 'object',
  properties: {
    hulpmodel: { type: 'string', enum: ['', 'opus', 'sonnet'] },
    hulpdenken: { type: 'string', enum: ['', 'medium', 'low'] },
    uitleg: { type: 'string' },
  },
  required: ['hulpmodel', 'hulpdenken', 'uitleg'],
  additionalProperties: false,
} as const
const geld = (n: number) => dollar(n)
/** `al`: what the limits set now already made cheaper over the last week (calculated and estimated), so a limit that works is not read as a saving of $0. */
export const vraag = (x: Beeld, nu: Keuze, al: { model: number; denk: number } = { model: 0, denk: 0 }) =>
  [
    t(
      'Je kiest twee instellingen van een plugin die het tokenverbruik van Claude Code verlaagt. Kies wat het meeste bespaart zonder merkbaar slechter werk. Wees voorzichtig: wat niet gemeten is, telt als risico.',
      'You choose two settings of a plugin that lowers the token use of Claude Code. Choose what saves the most without noticeably worse work. Be careful: what has not been measured counts as a risk.',
    ),
    '',
    t(
      `Verbruik van de laatste ${x.dagen} dagen (geteld door de plugin, API-prijzen): totaal ${geld(x.usd)}; hoofdchat ${geld(x.hoofdUsd)}; hulpagents ${geld(x.hulpUsd)}, waarvan uitvoer (denkwerk en antwoorden) ${geld(x.hulpUitUsd)}.`,
      `Use over the last ${x.dagen} days (counted by the plugin, API prices): total ${geld(x.usd)}; main chat ${geld(x.hoofdUsd)}; subagents ${geld(x.hulpUsd)}, of which output (thinking and answers) ${geld(x.hulpUitUsd)}.`,
    ),
    `${t('Hulpagents per model', 'Subagents per model')}: ${
      Object.entries(x.hulpModel)
        .sort((a, b) => b[1] - a[1])
        .map(([m, u]) => `${m} ${geld(u)}`)
        .join(', ') || t('geen', 'none')
    }.`,
    '',
    x.aboUsd > x.apiUsd
      ? t(
          'Betaling: abonnement. Dollars zijn hier de waarde tegen API-prijzen; de winst is later tegen de limiet aanlopen, geen lagere rekening.',
          'Payment: subscription. Dollars here are the value at API prices; the gain is reaching the limit later, not a lower bill.',
        )
      : x.apiUsd > 0
        ? t('Betaling: per token (API). Dollars zijn een schatting van de rekening.', 'Payment: per token (API). Dollars are an estimate of the bill.')
        : '',
    '',
    t(
      'Instelling 1, hulpmodel: het duurste model waarop een hulpagent mag draaien. "" = geen grens, "opus" of "sonnet".',
      'Setting 1, subagent model (JSON key hulpmodel): the most expensive model a subagent may run on. "" = no limit, "opus" or "sonnet".',
    ),
    t(
      `- "sonnet" had in deze dagen ${geld(x.alsSonnet)} gescheeld, "opus" ${geld(x.alsOpus)} (berekend uit de prijslijst).`,
      `- "sonnet" would have saved ${geld(x.alsSonnet)} over these days, "opus" ${geld(x.alsOpus)} (calculated from the price list).`,
    ),
    t(
      '- De kwaliteit van hulpagents op een goedkoper model is NIET gemeten. Hulpagents doen vooral zoek-, lees- en uitvoerwerk; zwaar ontwerpwerk kan slechter worden.',
      '- The quality of subagents on a cheaper model has NOT been measured. Subagents mostly search, read and carry out; heavy design work may get worse.',
    ),
    t(
      'Instelling 2, hulpdenken: het hoogste denkniveau van een hulpagent. "" = geen grens, "medium" of "low".',
      'Setting 2, subagent thinking (JSON key hulpdenken): the highest thinking level of a subagent. "" = no limit, "medium" or "low".',
    ),
    t(
      `- "low" gaf in een proef met korte taken 37% minder uitvoer dan niveau hoog, met dezelfde antwoorden. Van de uitvoer liep ${geld(x.hulpUitHoog)} op hoog of hoger: daarop is dat ${geld(x.alsLaag)}. Van ${geld(x.hulpUitOnbekend)} is het niveau niet bekend; daar is niets voor gerekend. Zwaar werk is niet getest. "medium" is niet gemeten en bespaart minder.`,
      `- In a trial with short tasks, "low" gave 37% less output than level high, with the same answers. Of the output, ${geld(x.hulpUitHoog)} ran on high or above: on that, this is ${geld(x.alsLaag)}. For ${geld(x.hulpUitOnbekend)} the level is not known; nothing is counted for it. Heavy work has not been tested. "medium" has not been measured and saves less.`,
    ),
    t(
      '- Alle bedragen gaan uit van evenveel tokens als nu; een ander model of niveau kan meer of minder stappen nodig hebben.',
      '- All amounts assume as many tokens as now; another model or level may need more or fewer steps.',
    ),
    '',
    t(`Nu ingesteld: hulpmodel "${nu.hulpmodel}", hulpdenken "${nu.hulpdenken}".`, `Set now: hulpmodel "${nu.hulpmodel}", hulpdenken "${nu.hulpdenken}".`),
    nu.hulpmodel
      ? t(
          `De grens op het hulpmodel die nu staat, scheelde de laatste week al ${geld(al.model)} (berekend). Het verbruik hierboven is met die grens gemaakt: de bedragen bij instelling 1 komen daar bovenop, en met "" vervalt wat de grens nu scheelt.`,
          `The subagent model limit set now already saved ${geld(al.model)} over the last week (calculated). The use above was made with that limit: the amounts under setting 1 come on top of it, and "" gives up what the limit saves now.`,
        )
      : '',
    nu.hulpdenken
      ? t(
          `De grens op het denkniveau die nu staat, scheelde de laatste week al ${geld(al.denk)} (geschat). De bedragen bij instelling 2 komen daar bovenop, en met "" vervalt wat de grens nu scheelt.`,
          `The subagent thinking limit set now already saved ${geld(al.denk)} over the last week (estimated). The amounts under setting 2 come on top of it, and "" gives up what the limit saves now.`,
        )
      : '',
    nu.hulpmodel || nu.hulpdenken ? t('Een bedrag van $0 bij de grens die al staat is dus geen reden om hem los te laten.', 'So an amount of $0 for the limit already set is no reason to drop it.') : '',
    x.dagen < 2 || x.usd < 5 ? t('Er zijn nog weinig cijfers: verander dan niets of kies alleen wat gemeten is.', 'There are few figures yet: then change nothing, or choose only what has been measured.') : '',
    t(
      'Antwoord met JSON: hulpmodel, hulpdenken en uitleg (hoogstens drie korte zinnen in gewoon Nederlands, met het bedrag dat je verwacht en wat het risico is).',
      'Answer with JSON: hulpmodel, hulpdenken and uitleg. uitleg: at most three short sentences in plain English, with the amount you expect and what the risk is; call the settings "subagent model" and "subagent thinking", never by their JSON keys.',
    ),
  ].join('\n')
export const leesAdvies = (tekst: string): Advies | null => {
  try {
    const j = JSON.parse(tekst.slice(tekst.indexOf('{'), tekst.lastIndexOf('}') + 1)) as Record<string, unknown>
    if (!['', 'opus', 'sonnet'].includes(j.hulpmodel as string) || !['', 'medium', 'low'].includes(j.hulpdenken as string) || typeof j.uitleg !== 'string') return null

    return { hulpmodel: j.hulpmodel as Advies['hulpmodel'], hulpdenken: j.hulpdenken as Advies['hulpdenken'], uitleg: j.uitleg.replace(/\s+/g, ' ').trim().slice(0, 600) }
  } catch {
    return null
  }
}
/** The list prices the amounts are made with, for the models used: dollars per million tokens. */
/** A price per million tokens: whole dollars bare, else two decimals or three where the price has them; the decimal sign of the chosen language. */
const perM = (n: number) => {
  const k = +n.toFixed(3)
  const s = Number.isInteger(k) ? String(k) : k.toFixed(Math.max(2, (String(k).split('.')[1] ?? '').length))

  return `$${t(s.replace('.', ','), s)}`
}
export const prijsRegels = (modellen: readonly string[]) =>
  [...modellen]
    .sort()
    .map(m => {
      const p = prijs(m, 0)

      return p
        ? t(`${m.replace('claude-', '')}: invoer ${perM(p[0])}, cache schrijven ${perM(p[0] * 1.25)}, cache lezen ${perM(p[1])}, uitvoer ${perM(p[2])}`, `${m.replace('claude-', '')}: input ${perM(p[0])}, cache write ${perM(p[0] * 1.25)}, cache read ${perM(p[1])}, output ${perM(p[2])}`)
        : t(`${m.replace('claude-', '')}: geen prijs bekend`, `${m.replace('claude-', '')}: no price known`)
    })
export const bronTekst = (bron: Bron, plan: string) =>
  bron === 'abo'
    ? t(
        `Je werkt op een abonnement${plan ? ` (${plan})` : ''}: verbruik binnen het abonnement wordt niet in dollars afgerekend maar telt tegen je limieten. De dollarbedragen hieronder zijn de waarde tegen API-prijzen.`,
        `You are on a subscription${plan ? ` (${plan})` : ''}: use within the subscription is not billed in dollars but counts against your limits. The dollar amounts below are the value at API prices.`,
      )
    : bron === 'api'
      ? t('Je betaalt per token (API): de dollarbedragen hieronder zijn een schatting van wat je betaalt, tegen de officiele prijslijst.', 'You pay per token (API): the dollar amounts below estimate what you pay, at the official price list.')
      : t('Of deze chat op een abonnement of per token (API) draait, is niet vast te stellen. De dollarbedragen zijn tegen API-prijzen.', 'Whether this chat runs on a subscription or per token (API) cannot be determined. The dollar amounts are at API prices.')
/** Said wherever the charge is explained, when the price of the plan is not known: the amount is an assumption, not certain. */
export const aannameTekst = (plan: string) =>
  t(
    `Let op, dit is niet zeker: ${plan ? `de plugin kent de prijs van je abonnement (${plan}) niet` : 'de plugin kan niet lezen welk abonnement je hebt'}. Voor je tegoed neemt hij daarom de laagste prijs aan: Pro, $${LAAGSTE_PRIJS} per maand.`,
    `Note, this is not certain: the plugin ${plan ? `does not know the price of your plan (${plan})` : 'cannot read which plan you have'}. For your credit it therefore assumes the lowest price: Pro, $${LAAGSTE_PRIJS} a month.`,
  )
export const naamModel = (g: string) => (g === 'sonnet' ? t('hoogstens Sonnet', 'at most Sonnet') : g === 'opus' ? t('hoogstens Opus', 'at most Opus') : t('geen grens', 'no limit'))
export const naamDenk = (g: string) => (g === 'low' ? t('hoogstens laag', 'at most low') : g === 'medium' ? t('hoogstens middel', 'at most medium') : t('geen grens', 'no limit'))

