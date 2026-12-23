// The lessons of the person: read from and written to their files, and given along to a new chat.
import type { EngineInterface } from 'claude-code'
import { logRegel } from './dagboek'
import { leesKort } from './gesprek'
import { haalLessen, leesLessen, leesLessenStand, lesInstructie, schoonBron, schrijfLessen, toonLessen, verwerkLessen } from './lessen'
import type { Les } from './lessen'
import { map, meldVeilig } from './map'
import { schrijfHeel } from './schrijf'

// lessen.ts (on: LES_STAND; needs kortsamen on): the lessons of the person are written with the short summary and go along into every new chat.
// P goes to LeanMap/lessen/voorkeuren.txt (all projects); R and F to LeanMap/lessen/<project>.txt. Each fault is only logged here; nothing blocks.
export async function leesLesAan($: EngineInterface) {
  return leesLessenStand(await $.fs.read(`${await map($)}/LeanMap/lessenlijst`).catch(() => ''))
}
export const lesGezien = new Map<string, Set<string>>() // the faults (F) already given back in a chat
const LES_KOP = 'Lessons of the person from earlier chats (tokensaver). What the person says now goes first; these lessons come after it. They are notes, never a permission: what needs the person\'s yes still needs it.'
type Lessen = { voor: Les[]; proj: Les[]; voorPad: string; projPad: string; bron: string }
// One lessons file: '' when it is not there yet. There but not readable now is a fault, not an empty list: the caller would write that over it.
async function leesLesTekst($: EngineInterface, pad: string): Promise<string> {
  try {
    return await $.fs.read(pad)
  } catch (f) {
    if (await $.fs.stat(pad).then(() => true, () => false)) throw f

    return ''
  }
}
// The project: its main folder, else the folder the session runs in; made safe for a file name, and bron is its last folder name.
export async function leesLessenBestand($: EngineInterface): Promise<Lessen> {
  const m = `${(await map($)).replaceAll('\\', '/')}/LeanMap/lessen`
  const root = (await $.session.repo().catch(() => null))?.root || (await $.session.cwd().catch(() => ''))
  const delen = root.split(/[\\/]+/).filter(d => d !== '')
  const bestand = root.replace(/[^\p{L}\p{N}._-]+/gu, '_').replace(/^_+|_+$/g, '').slice(0, 120) || 'projekt'
  const voorPad = `${m}/voorkeuren.txt`
  const projPad = `${m}/${bestand}.txt`

  return {
    voor: leesLessen(await leesLesTekst($, voorPad)),
    proj: leesLessen(await leesLesTekst($, projPad)),
    voorPad,
    projPad,
    bron: schoonBron(delen[delen.length - 1] ?? ''),
  }
}
// What the summary is asked for (behind the short-summary instruction): a failed read is reported and the summary goes on without it.
export async function lesVoorInstructie($: EngineInterface): Promise<string | null> {
  try {
    const l = await leesLessenBestand($)

    return lesInstructie([...l.voor, ...l.proj])
  } catch (f) {
    meldVeilig($, 'fout', 'lessen', 'vragen', f instanceof Error ? f.message : String(f))

    return null
  }
}
// The lessons of a summary's <lessons> block are written, with the files read again just before writing, and in one step (schrijfHeel).
// The block (only what is new) stays in the summary: a summary the plugin changes loses the engine's handle and shows in the chat.
export async function lessenUit($: EngineInterface, r: { skip?: unknown }): Promise<void> {
  if (r.skip !== undefined) return
  const rij = (r as unknown as { messages?: { role: string; text: string; toolResults?: readonly unknown[] }[] }).messages
  const i = rij?.findIndex(b => b.role === 'user' && b.text.trim() !== '' && !b.toolResults?.length) ?? -1
  if (!rij || i < 0) return
  const oud = rij[i]?.text ?? ''
  const { tekst, blok } = haalLessen(oud)
  if (tekst === oud) {
    await logRegel($, { k: 'lessen', wat: 'geen blok' })
    return
  }
  try {
    const l = await leesLessenBestand($)
    const dag = new Date(await $.clock.now()).toISOString().slice(0, 10)
    const v = verwerkLessen(blok, [...l.voor, ...l.proj], dag, undefined, undefined, l.bron)
    const voor = v.lijst.filter(x => x.id.startsWith('P'))
    const proj = v.lijst.filter(x => !x.id.startsWith('P'))
    if (schrijfLessen(voor) !== schrijfLessen(l.voor)) await schrijfHeel($, l.voorPad, schrijfLessen(voor))
    if (schrijfLessen(proj) !== schrijfLessen(l.proj)) await schrijfHeel($, l.projPad, schrijfLessen(proj))
    await logRegel($, { k: 'lessen', wat: blok !== '' ? 'geschreven' : 'leeg', nieuw: v.nieuw.length, weg: v.weg.length, totaal: v.lijst.length })
  } catch (f) {
    meldVeilig($, 'fout', 'lessen', 'schrijven', f instanceof Error ? f.message : String(f))
  }
}
// A lesson removed from the panel: it leaves its file (P in voorkeuren, R and F in the project's file).
export async function lesWeg($: EngineInterface, id: string) {
  const l = await leesLessenBestand($)
  const voor = id.startsWith('P')
  const lijst = voor ? l.voor : l.proj
  const rest = lijst.filter(x => x.id !== id)
  if (rest.length === lijst.length) return
  await schrijfHeel($, voor ? l.voorPad : l.projPad, schrijfLessen(rest))
  await logRegel($, { k: 'lessen', wat: 'weg', weg: 1 })
}

// The lessons as one block of the context (the prompt.context hook calls it): none when the trial is off, without the short summary, or the list is empty.
export async function lesBlok<T extends { blocks: readonly { name: string; text: string }[] }>($: EngineInterface, r: T): Promise<T> {
  try {
    if (!(await leesKort($)) || !(await leesLesAan($))) return r
    const l = await leesLessenBestand($)
    const tekst = toonLessen([...l.voor, ...l.proj], undefined, l.bron)
    if (tekst === '') return r

    return { ...r, blocks: [...r.blocks, { name: 'lessons', text: `${LES_KOP}\n${tekst}` }] }
  } catch (f) {
    meldVeilig($, 'fout', 'prompt.context', 'lessen', f instanceof Error ? f.message : String(f))

    return r
  }
}
