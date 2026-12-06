// Which features need a licence, and whether this person has one. The rules are the plugin's own (BELEID, switched on with
// BETALEN_AAN); a licence signed by the seller (LeanMap/licentie.json, {"token":"tl1..."}, checked by hooks/tegoed.mjs) replaces
// them, for example to open everything for one person. An unsigned or broken file counts for nothing.

/**
 * The features a licence can switch. The first eight are tokensaver's own technique; the last two are settings anyone could make
 * themselves (which model and how much thinking a subagent gets). The panel and the counters are no feature: always there.
 */
export const FUNCTIES = [
  ['kaart', 'Kaart bij lange bestanden'],
  ['kort', 'Ingekorte uitvoer'],
  ['begin', 'Korter begin'],
  ['browser', 'Zuinige browser'],
  ['beeld', 'Bestand als afbeelding'],
  ['warmhouden', 'Cache warmhouden'],
  ['uitbesteden', 'Uit handen geven'],
  ['eencontrole', 'Een controle per bouw'],
  ['hulpmodel', 'Model hulpagents'],
  ['hulpdenken', 'Denkniveau hulpagents'],
] as const
export type Functie = (typeof FUNCTIES)[number][0]
/**
 * `betaald`: features that need a licence (none: all free). `plannen`: beginnings of the plan names that have to pay, such as
 * "Max" (none: every plan). `open`: the features this person's licence unlocks, until and including `tot` (YYYY-MM-DD, '' = no end).
 */
export type Licentie = { v: 1; betaald: string[]; plannen: string[]; open: string[]; tot: string }
export const leegLicentie = (): Licentie => ({ v: 1, betaald: [], plannen: [], open: [], tot: '' })
/**
 * The owner's rules (6 Dec 2026, turned round the same day): tokensaver's own technique needs credit, on every plan (`plannen` empty
 * = every plan, also one not known); the settings anyone could make themselves (hulpmodel, hulpdenken), the panel and the counters
 * stay free. Every new computer gets a welcome credit once (verkoop/server, /welkom), so the technique can be tried first.
 * What is taken off the credit is in tegoed.ts (afschrijving): 5% of what the technique provably saved, never of the settings.
 */
export const BELEID: Licentie = { v: 1, betaald: ['kaart', 'kort', 'begin', 'browser', 'beeld', 'warmhouden', 'uitbesteden', 'eencontrole'], plannen: [], open: [], tot: '' }
/** On since 6 Dec 2026: the sales server at api.tokensaver.ai takes payments and activates codes. */
export const BETALEN_AAN = true
/** The rules that count: a signed licence when there is one, otherwise the plugin's own. */
export const geldend = (getekend: Licentie | null, aan = BETALEN_AAN): Licentie => getekend ?? (aan ? BELEID : leegLicentie())
/** The plan name moetBetalen looks at: an API login is 'API', whatever subscription the same person may also have. */
export const planVoor = (bron: string, plan: string) => (bron === 'api' ? 'API' : plan)
const isLijst = (x: unknown): x is string[] => Array.isArray(x) && x.every(y => typeof y === 'string')
export const leesLicentie = (tekst: string): Licentie => {
  try {
    const o = JSON.parse(tekst) as Partial<Licentie> | null
    if (!o || o.v !== 1) return leegLicentie()

    return { v: 1, betaald: isLijst(o.betaald) ? o.betaald : [], plannen: isLijst(o.plannen) ? o.plannen : [], open: isLijst(o.open) ? o.open : [], tot: typeof o.tot === 'string' ? o.tot : '' }
  } catch {
    return leegLicentie()
  }
}
/** Does this plan have to pay at all? A plan that is not known does not: nobody is locked out by a guess. */
export const moetBetalen = (l: Licentie, plan: string) => l.betaald.length > 0 && (l.plannen.length === 0 ? true : plan !== '' && l.plannen.some(p => plan.toLowerCase().startsWith(p.toLowerCase())))
/** `tegoed`: credit bought in advance (LeanMap/tegoed.json, see tegoed.ts); while there is any, every paid feature is open. */
export const mag = (l: Licentie, functie: Functie, plan: string, vandaag: string, tegoed = 0) =>
  !l.betaald.includes(functie) || !moetBetalen(l, plan) || tegoed > 0 || (l.open.includes(functie) && (l.tot === '' || vandaag <= l.tot))
/** What the settings page says once the credit is gone and the paid features close. */
export const TERUGVAL = 'tegoed op: de tokensaver-techniek staat uit, de gratis instellingen werken door'
/** One line for the settings page. */
export const licentieTekst = (l: Licentie, plan: string, vandaag: string, tegoed = 0) => {
  if (l.betaald.length === 0) return 'alles gratis'
  if (!moetBetalen(l, plan)) return `gratis op jouw abonnement${plan ? ` (${plan})` : ''}`
  if (tegoed > 0) return `tegoed $${tegoed.toFixed(2)}: alles open`
  const dicht = FUNCTIES.filter(([f]) => !mag(l, f, plan, vandaag, tegoed)).map(([, naam]) => naam)

  return dicht.length === 0 ? `betaald${l.tot ? `, geldig tot en met ${l.tot}` : ''}` : TERUGVAL
}
/** The features open here now: what the hooks outside the engine (kaart-hook.mjs, the kaart and lean-browser scripts) read from LeanMap/open.json. */
export const openNu = (l: Licentie, plan: string, vandaag: string, tegoed = 0): Functie[] => FUNCTIES.filter(([f]) => mag(l, f, plan, vandaag, tegoed)).map(([f]) => f)
