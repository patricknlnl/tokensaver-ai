// The saving shown at the moment itself: one line after a pause the cache was kept warm through, and one sentence per week.
import { dollar } from './geld'
import { aboWaarde } from './spaar'
import type { Abo, Tijdvak } from './spaar'
import type { SchadePost } from './schade'
import type { Beeld } from './instel'
import { t } from './taal'
import { waarde } from './tabel'

const usd = (n: number) => dollar(n)
/** After a pause that was kept warm: what it saved, with what the reads cost taken off. */
export const warmZin = (gered: number, kost: number, ms: number) =>
  t(
    `tokensaver.ai: de chat is ${Math.round(ms / 60000)} minuten warm gehouden; dat scheelde ${usd(gered - kost)} (API-waarde, na aftrek van ${usd(kost)} voor het lezen).`,
    `tokensaver.ai: the chat was kept warm for ${Math.round(ms / 60000)} minutes; that saved ${usd(gered - kost)} (API value, after ${usd(kost)} for the reads).`,
  )
const dagen = (van: string, tot: string) => Math.round((Date.parse(tot) - Date.parse(van)) / 864e5)
/** Once per seven days: counted from the last sentence, or from the first day of the day book. */
export const moetWeek = (laatst: string, sinds: string, vandaag: string) => {
  const basis = /^\d{4}-\d\d-\d\d$/.test(laatst) ? laatst : sinds

  return basis !== '' && dagen(basis, vandaag) >= 7
}
/** One sentence: the counted saving of the last seven days in the money really paid, and how often a shortening was looked into after all. */
export const weekZin = (week: Tijdvak, abo: Abo, kort: SchadePost | undefined) => {
  const api = week.eigen.api + week.instelling.api
  const opAbo = week.eigen.abo + week.instelling.abo
  const alles = api + opAbo + week.eigen.onbekend + week.instelling.onbekend
  const w = opAbo > 0 ? aboWaarde(abo, opAbo) : null
  const geld =
    alles < -0.004
      ? t(`per saldo ${usd(-alles)} gekost (API-waarde)`, `on balance it cost ${usd(-alles)} (API value)`)
      : w
        ? t(`${usd(w.geld + api)} van je abonnement bespaard (${w.pct.toFixed(1).replace('.', ',')}% van je weeklimiet; API-waarde ${usd(alles)})`, `${usd(w.geld + api)} of your subscription saved (${w.pct.toFixed(1)}% of your weekly limit; API value ${usd(alles)})`)
        : t(`${usd(Math.max(alles, 0))} bespaard (API-waarde)`, `${usd(Math.max(alles, 0))} saved (API value)`)
  const schade = kort && kort.n > 0 ? t(` ${kort.n} keer uitvoer ingekort, ${kort.terug} keer keek de AI toch in de rest.`, ` Output shortened ${kort.n} times; ${kort.terug} times the AI looked into the rest after all.`) : ''

  return t(`tokensaver.ai, laatste 7 dagen: ${geld}.${schade}`, `tokensaver.ai, last 7 days: ${geld}.${schade}`)
}
/** Under this many dollars in the period the advice is not worth a sentence. */
export const MIN_MODELADVIES = 5
/** Advice from the person's own numbers, never a switch: what the main chat's requests on the dearest model had cost less one step down.
 * The same tokens at two prices; '' when it is too little to name. */
export const modelZin = (x: Pick<Beeld, 'dagen' | 'hoofdModel' | 'hoofdAlsOpus'>) => {
  if (!(x.hoofdAlsOpus >= MIN_MODELADVIES)) return ''
  const fable = Object.entries(x.hoofdModel)
    .filter(([m]) => waarde<boolean>('FABLE_BUDGET', m))
    .reduce((n, [, h]) => n + h.usd, 0)

  return t(
    ` Modeladvies: je hoofdchat liep de laatste ${x.dagen} dagen voor ${usd(fable)} op Fable 5.2; op Opus 5.5 hadden dezelfde tokens ${usd(x.hoofdAlsOpus)} minder gekost (berekend, API-waarde; een ander model doet ander werk, jij kiest).`,
    ` Model advice: in the last ${x.dagen} days your main chat ran ${usd(fable)} on Fable 5.2; on Opus 5.5 the same tokens would have cost ${usd(x.hoofdAlsOpus)} less (calculated, API value; another model does different work, your choice).`,
  )

}
