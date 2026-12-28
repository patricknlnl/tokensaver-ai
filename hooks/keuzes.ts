// Reads the person's settings from LeanMap: subagents, map, chain, one review, image, table.
import type { EngineInterface } from 'claude-code'
import { lees } from './aanuit'
import { beeldKeuze } from './beeld'
import { isAan } from './cache5'
import { ketenDrempel } from './keten'
import { map } from './map'
import { modelStaat, zorgModel } from './model'
import { magHier } from './open'
import { leesPauzeSamen } from './pauze'
import { t as tr } from './taal'
import { programma, zetLagen } from './tabel'
import { zinGekozen } from './toernooi'

// The dearest model a subagent may run on: LeanMap/hulpmodel holds "opus", "sonnet" or nothing (no limit). One file for all chats.
export async function leesGrens($: EngineInterface) {
  try {
    const t = (await $.fs.read(`${await map($)}/LeanMap/hulpmodel`)).trim()

    return (t === 'opus' || t === 'sonnet') && (await magHier($, 'hulpmodel')) ? t : ''
  } catch {
    return ''
  }
}
export const grensTekst = (g: string) => (g ? tr(`Hulpagents draaien hoogstens op ${g}.`, `Subagents run on ${g} at most.`) : tr('Hulpagents draaien op het gevraagde model.', 'Subagents run on the model asked for.'))
// How hard a subagent may think at most: LeanMap/hulpdenken holds "low", "medium" or nothing (no limit). One file for all chats.
// Measured on 4 kinds of short tasks (2 Dec 2026): low against high gave 37% fewer output tokens and the same answers; heavy work was not tried.
export const DENK: Record<string, number> = { low: 1, medium: 2, high: 3, xhigh: 4, max: 5 }
export async function leesDenk($: EngineInterface) {
  try {
    const t = (await $.fs.read(`${await map($)}/LeanMap/hulpdenken`)).trim()

    return (t === 'low' || t === 'medium') && (await magHier($, 'hulpdenken')) ? t : ''
  } catch {
    return ''
  }
}
export const denkTekst = (g: string) =>
  g ? tr(`Hulpagents denken hoogstens op niveau ${g === 'low' ? 'laag' : 'middel'}.`, `Subagents think at level ${g} at most.`) : tr('Hulpagents denken op het gevraagde niveau.', 'Subagents think at the level asked for.')
export async function kaartPad($: EngineInterface) {
  return `${await map($)}/LeanMap/kaartuit`
}
export async function leesKaartUit($: EngineInterface) {
  try {
    return (await $.fs.read(await kaartPad($))).trim() === '1'
  } catch {
    return false
  }
}
export async function leesBesteedUit($: EngineInterface) {
  try {
    const b = (await $.fs.read(`${await map($)}/LeanMap/uitbesteden`)).trim()

    if (!(await magHier($, 'uitbesteden'))) return ''

    return b === 'opus' ? 'opus' : b === 'sonnet' || b === '1' ? 'sonnet' : ''
  } catch {
    return ''
  }
}
export async function leesEenControle($: EngineInterface) {
  try {
    const c = (await $.fs.read(`${await map($)}/LeanMap/eencontrole`)).trim()
    return (c === '1' || c === 'auto') && (await magHier($, 'eencontrole')) ? c : ''
  } catch {
    return ''
  }
}
// De keten (keten.ts), bèta: alleen aan als LeanMap/keten een drempel bevat (zuinig, gewoon, altijd; 1 = gewoon) en de plugin zelf aan staat.
// Uit (''): geen instructie en geen gereedschap.
export async function leesKetenDrempel($: EngineInterface) {
  return ((await lees($)) ? '' : ketenDrempel(await $.fs.read(`${await map($)}/LeanMap/keten`).catch(() => '')))
}
export async function leesKeten($: EngineInterface) {
  return (await leesKetenDrempel($)) !== ''
}
// The tournament sentence (toernooi.ts): at the end of the main chat's system prompt while it thinks at level max.
// LeanMap/toernooizin holds "0" when the person put it off; anything else, or no file, is on.
export async function leesToernooi($: EngineInterface) {
  return zinGekozen(await $.fs.read(`${await map($)}/LeanMap/toernooizin`).catch(() => ''))
}
export async function leesCache5($: EngineInterface) {
  try {
    return isAan(await $.fs.read(`${await map($)}/LeanMap/cache5m`))
  } catch {
    return false
  }
}
// The user's own rules (LeanMap/tabel.json, '' when missing) and the program (TOKENSAVER_PROGRAMMA), read at each session start and prompt: tabel.ts uses them.
export async function leesTabel($: EngineInterface) {
  const tekst = await $.fs.read(`${await map($)}/LeanMap/tabel.json`).catch(() => '')
  zetLagen(tekst, (await $.env.get('TOKENSAVER_PROGRAMMA').catch(() => undefined)) ?? undefined)
}
// The program, the main chat's model (as the panel knows it) and the own rules' text: what the Geavanceerd card of the settings tab shows and writes for.
export async function tabelPaneel($: EngineInterface) {
  await zorgModel($).catch(() => undefined)
  return {
    prog: programma((await $.env.get('TOKENSAVER_PROGRAMMA').catch(() => undefined)) ?? undefined),
    model: modelStaat.hoofdModelNu,
    tekst: await $.fs.read(`${await map($)}/LeanMap/tabel.json`).catch(() => ''),
  }
}
export async function leesPauzeStand($: EngineInterface) {
  return leesPauzeSamen(await $.fs.read(`${await map($)}/LeanMap/pauzesamen`).catch(() => ''))
}
export async function leesBeeldKeuze($: EngineInterface) {
  return beeldKeuze(await $.fs.read(`${await map($)}/LeanMap/beeld`).catch(() => ''))
}
export async function leesBeeldMeer($: EngineInterface) {
  return (await $.fs.read(`${await map($)}/LeanMap/beeldmeer`).catch(() => '')).trim() === '1'
}
export async function leesBeeldUitvoer($: EngineInterface) {
  return (await $.fs.read(`${await map($)}/LeanMap/beelduitvoer`).catch(() => '')).trim() === '1'
}
