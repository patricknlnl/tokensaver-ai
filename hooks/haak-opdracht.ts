// The hook on the command /tokensaver.
import type { On } from 'claude-code'
import { lees, leesVers } from './aanuit'
import { aboPad, leesAbo } from './abonnement'
import { cijfers, meet } from './balk'
import { doorLog, doorPad, doorduwStaat, planDuw, stopDuw } from './doorduw'
import { PAUZE, leesUren } from './doorwerk'
import { PRIJSDATUM, dollar } from './geld'
import { denkTekst, grensTekst, leesDenk, leesGrens } from './keuzes'
import { leesTegoedHier } from './krediet'
import { map, meldVeilig } from './map'
import { codeVan, vensterVan, wensVan } from './opdracht'
import { geenPaneel, openPaneel } from './paneelstand'
import { totStop } from './rij'
import { tekst, zet } from './schakel'
import { t as tr } from './taal'
import { leesTaal } from './taalkeuze'
import { saldo } from './tegoed'
import { kiesVensterKeuze, vensterNaam, vensterNuTekst, vensterStand } from './vensterkeus'
import { voerCodeIn } from './welkom'

export const haakOpdracht = (on: On): void => {
  on('command.run', { command: 'tokensaver' }, async ($, e, next) => totStop(next.signal, async () => {
    await leesTaal($).catch(() => undefined)
    // English and Dutch words both work: the English ones are turned into the Dutch ones (opdracht.ts)
    const wens = wensVan(e.args ?? '')
    const onderdeel = /^(aan|uit|instellingen|hulpmodel|hulpdenken|abonnement|tegoed|doorwerken|venster|meld)\b/.exec(wens)?.[1] ?? (wens === '' ? 'geen' : 'onbekend')
    // the reports switch itself is not counted: off means nothing more is kept
    if (onderdeel !== 'meld') meldVeilig($, 'actie', 'commando', onderdeel)
    const hulp = /^hulpmodel (opus|sonnet|uit)$/.exec(wens)?.[1]
    const denk = /^hulpdenken (laag|middel|uit)$/.exec(wens)?.[1]
    const prijsMaand = /^abonnement (\d+(?:[.,]\d+)?)$/.exec(wens)?.[1]
    // The code is case-sensitive: taken from the arguments as typed, not from the lower-cased wish.
    if (/^tegoed\b/.test(wens)) {
      const code = codeVan(e.args ?? '')
      if (!code) {
        try {
          const t = await leesTegoedHier($)
          return { text: tr(`Tegoed: ${dollar(saldo(t))}. Nieuw tegoed: /tokensaver tegoed <code>.`, `Credit: ${dollar(saldo(t))}. To add credit: /tokensaver credit <code>.`) }
        } catch {
          return { text: tr('Het tegoed toevoegen is niet gelukt.', 'Adding the credit did not work.') }
        }
      }
      return { text: await voerCodeIn($, code) }
    }
    if (prijsMaand) {
      try {
        const a = await leesAbo($)
        await $.fs.write(await aboPad($), JSON.stringify({ ...a, prijsMaand: Number(prijsMaand.replace(',', '.')), isEigenPrijs: true }))

        return { text: tr(`De besparing op je abonnement wordt nu omgerekend met $${prijsMaand} per maand.`, `The saving on your subscription is now converted at $${prijsMaand} per month.`) }
      } catch {
        return { text: tr('Omzetten is niet gelukt.', 'The change did not work.') }
      }
    }
    const door = /^doorwerken ?(.*)$/.exec(wens)?.[1]
    if (door !== undefined) {
      const uren = leesUren(door)
      if (uren === null) return { text: tr('Gebruik: /tokensaver doorwerken (12 uur), /tokensaver doorwerken 6, of /tokensaver doorwerken uit.', 'Use: /tokensaver keep-working (12 hours), /tokensaver keep-working 6, or /tokensaver keep-working off.') }
      try {
        const tot = uren === 0 ? 0 : (await $.clock.now()) + uren * 3_600_000
        await $.fs.write(await doorPad($), JSON.stringify({ tot }))
        await doorLog($, { k: uren === 0 ? 'uit' : 'aan', uren })
        doorduwStaat.duwen = 0
        if (uren === 0) stopDuw()
        else await planDuw($)

        const om = new Date(tot).toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })

        return {
          text:
            uren === 0
              ? tr('Doorwerken staat uit in deze chat.', 'Keep working is off in this chat.')
              : tr(
                  `Doorwerken staat ${uren} uur aan in deze chat, tot ${om}. Opdrachten die alleen lezen gaan zonder vragen door, en na ${PAUZE / 60000} minuten stilte krijgt de chat een duwtje om verder te gaan. Uitzetten: /tokensaver doorwerken uit.`,
                  `Keep working is on for ${uren} hours in this chat, until ${om}. Commands that only read go ahead without asking, and after ${PAUZE / 60000} minutes of silence the chat gets a nudge to go on. To turn it off: /tokensaver keep-working off.`,
                ),
        }
      } catch {
        return { text: tr('Omzetten is niet gelukt.', 'The change did not work.') }
      }
    }
    // the compaction window: /tokensaver venster shows it, with a number, auto or uit (off) it is set
    const vensterWens = /^venster(?: (.+))?$/.exec(wens)
    if (vensterWens) {
      const keuze = vensterWens[1] === undefined ? undefined : vensterVan(vensterWens[1])
      if (keuze === null)
        return {
          text: tr(
            'Gebruik: /tokensaver venster 200000 (of 300k), /tokensaver venster auto, of /tokensaver venster uit (dan kiest Claude Code zelf). Van 100000 tot 1000000.',
            'Use: /tokensaver window 200000 (or 300k), /tokensaver window auto, or /tokensaver window off (then Claude Code decides). From 100000 to 1000000.',
          ),
        }
      try {
        if (keuze !== undefined) await kiesVensterKeuze($, keuze)
      } catch {
        return { text: tr('Omzetten is niet gelukt.', 'The change did not work.') }
      }
      const v = await vensterStand($)

      return { text: `${tr(`Samenvatten (autocompact): ${vensterNaam(v.keuze)}${(await lees($)) ? ' (tokensaver staat uit: Claude Code kiest)' : ''}.`, `Compacting (autocompact): ${vensterNaam(v.keuze)}${(await lees($)) ? ' (tokensaver is off: Claude Code decides)' : ''}.`)} ${vensterNuTekst(v)}`.trim() }
    }
    const meldWens = /^meld (uit|aan)$/.exec(wens)?.[1]
    if (meldWens) {
      // like on and off: a file under LeanMap says it; meld uit makes it, meld aan takes it away
      await (meldWens === 'uit' ? $.fs.write(`${await map($)}/LeanMap/meld-uit`, '1') : $.fs.remove(`${await map($)}/LeanMap/meld-uit`)).catch(() => undefined)
      // what was counted but not yet sent goes too, so turning it on again later sends nothing from before
      if (meldWens === 'uit') await $.fs.remove(`${await map($)}/LeanMap/meld.json`).catch(() => undefined)
      return { text: meldWens === 'uit' ? tr('tokensaver.ai stuurt geen meldingen meer. Weer aan: /tokensaver meld aan.', 'tokensaver.ai no longer sends reports. On again: /tokensaver reports on.') : tr('tokensaver.ai stuurt weer anonieme meldingen. Uit: /tokensaver meld uit.', 'tokensaver.ai sends anonymous reports again. Off: /tokensaver reports off.') }
    }
    if (wens === 'meld') return { text: tr('Gebruik: /tokensaver meld uit of /tokensaver meld aan.', 'Use: /tokensaver reports off or /tokensaver reports on.') }
    if (wens === 'instellingen') {
      const r = await openPaneel($).catch(() => null)

      return { text: r?.isPlaced ? tr('De instellingen van tokensaver.ai staan open.', 'The tokensaver.ai settings are open.') : geenPaneel() }
    }
    if (wens !== '' && wens !== 'aan' && wens !== 'uit' && !hulp && !denk)
      return {
        text: tr(
          'Gebruik: /tokensaver aan, /tokensaver uit, /tokensaver hulpmodel opus, sonnet of uit, /tokensaver hulpdenken laag, middel of uit, /tokensaver venster 200000, auto of uit, /tokensaver meld uit of aan, of /tokensaver instellingen',
          'Use: /tokensaver on, /tokensaver off, /tokensaver subagent-model opus, sonnet or off, /tokensaver subagent-thinking low, medium or off, /tokensaver window 200000, auto or off, /tokensaver reports off or on, or /tokensaver settings',
        ),
      }
    try {
      if (denk) await $.fs.write(`${await map($)}/LeanMap/hulpdenken`, denk === 'laag' ? 'low' : denk === 'middel' ? 'medium' : '')
      else if (hulp) await $.fs.write(`${await map($)}/LeanMap/hulpmodel`, hulp === 'uit' ? '' : hulp)
      else if (wens !== '') await zet($, wens === 'uit')
    } catch {
      return { text: tr('Omzetten is niet gelukt.', 'The change did not work.') }
    }

    return {
      text: `${tekst(await leesVers($))} ${grensTekst(await leesGrens($))} ${denkTekst(await leesDenk($))} ${cijfers(await meet($))}. ${tr(
        `Dollars tegen de officiele API-prijzen van ${PRIJSDATUM}; de regels waaruit het bedrag bestaat staan per chat in LeanMap/geld-<chat>.json.`,
        `Dollars at the official API prices of ${PRIJSDATUM}; the rows the amount is made of are kept per chat in LeanMap/geld-<chat>.json.`,
      )}`,
    }
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'command.run', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}
