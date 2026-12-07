// Which features need a licence, and whether this person has one. The rules are the plugin's own (BELEID, switched on with
// BETALEN_AAN); a licence signed by the seller (LeanMap/licentie.json, {"token":"tl1..."}, checked by hooks/tegoed.mjs) replaces
// them, for example to open everything for one person. An unsigned or broken file counts for nothing.

import { BELEID } from './beleid'
import type { Licentie } from './beleid'
import { dollar } from './geld'
import { t } from './taal'

/**
 * The features a licence can switch. The first nine are tokensaver's own technique; the last two are settings anyone could make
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
  ['toernooi', 'Zuinige instructie op max'],
  ['hulpmodel', 'Model hulpagents'],
  ['hulpdenken', 'Denkniveau hulpagents'],
] as const
export type Functie = (typeof FUNCTIES)[number][0]
export type { Licentie } from './beleid'
export { BELEID } from './beleid'
export const leegLicentie = (): Licentie => ({ v: 1, betaald: [], plannen: [], open: [], tot: '' })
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
export const terugval = () => t('tegoed op: de tokensaver-techniek staat uit, de gratis instellingen werken door', "credit used up: tokensaver's technique is off, the free settings keep working")
/** One line for the settings page. */
export const licentieTekst = (l: Licentie, plan: string, vandaag: string, tegoed = 0) => {
  if (l.betaald.length === 0) return t('alles gratis', 'all free')
  if (!moetBetalen(l, plan)) return t(`gratis op jouw abonnement${plan ? ` (${plan})` : ''}`, `free on your plan${plan ? ` (${plan})` : ''}`)
  if (tegoed > 0) return t(`tegoed ${dollar(tegoed)}: alles open`, `credit ${dollar(tegoed)}: everything open`)
  const dicht = FUNCTIES.filter(([f]) => !mag(l, f, plan, vandaag, tegoed)).map(([, naam]) => naam)

  return dicht.length === 0 ? t(`betaald${l.tot ? `, geldig tot en met ${l.tot}` : ''}`, `paid${l.tot ? `, valid through ${l.tot}` : ''}`) : terugval()
}
/** The features open here now: what the hooks outside the engine (kaart-hook.mjs, the kaart and lean-browser scripts) read from LeanMap/open.json. */
export const openNu = (l: Licentie, plan: string, vandaag: string, tegoed = 0): Functie[] => FUNCTIES.filter(([f]) => mag(l, f, plan, vandaag, tegoed)).map(([f]) => f)
