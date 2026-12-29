// Reading as images: which models, long output, pasted messages and reports as an image, and what each image counted.
import type { EngineInterface } from 'claude-code'
import { UITVOER_KOP, beeldEnv, beeldStand, beeldVoorModel, leesBeeldUit, loontBeeld, magUitvoerBeeld, padMerk, padSleutel } from './beeld'
import { beeldLog, logRegel, reden } from './dagboek'
import { tel } from './kasboek'
import { leesBeeldKeuze, leesBeeldMeer, leesBeeldUitvoer } from './keuzes'
import { chatId, map, meldVeilig, telFout } from './map'
import { laatsteRegel } from './meld'
import { hulpModel, modelStaat, modelVan } from './model'
import { pythonMetPIL } from './node'
import { magHier } from './open'
import { isOudePlak, plakTekst, verslagTekst } from './plak'
import { waarde } from './tabel'
import { telSchade, zelfuitStaat } from './zelfuit'

// Shared with other files: read and set as beeldwerkStaat.<name>.
export const beeldwerkStaat = {
  // Trial, off unless LeanMap/beeld holds 1 (Fable) or 2 (Fable and Opus): a text file as images (beeld.ts, beeld.py).
  // Optional, off unless LeanMap/beeldmeer holds 1, and only with the paid part 'beeld' on: more as images where a misread is more
  // likely or was not measured (long output and the summary on Opus, a long WebFetch answer by a file; the summary on Fable too).
  beeldMeerNu: false,
  // Trial, off unless LeanMap/beelduitvoer holds 1: only long command output as images on Opus too (its middle letter read 210/210 on 5.6),
  // without the other parts of 'more as images'.
  beeldUitvoerNu: false,
  beeldAanNu: false, // the switch LeanMap/beeld, as read at the start and at each prompt
  beeldKeuzeNu: '' as '' | '1' | '2', // which models: '1' Fable, '2' Fable and Opus
  tekenend: 0,
}

export async function leesBeeld($: EngineInterface) {
  try {
    beeldwerkStaat.beeldKeuzeNu = await leesBeeldKeuze($)
    beeldwerkStaat.beeldMeerNu = await leesBeeldMeer($)
    beeldwerkStaat.beeldUitvoerNu = await leesBeeldUitvoer($)
    return beeldwerkStaat.beeldKeuzeNu !== '' && (await magHier($, 'beeld'))
  } catch (x) {
    meldVeilig($, 'fout', 'beeld', String((x as Error)?.name || 'stil'), String((x as Error)?.message ?? ''))
    return false
  }
}
/** A drawing that failed is counted for the reports: how the program ended, the kind of its error and how long it took, never the text it drew. */
export function meldTeken($: EngineInterface, bron: string, r: { exitCode: number | null; stderr: string }, ms: number) {
  meldVeilig($, 'fout', 'beeld-tekenen', `${bron} exit ${r.exitCode}`, `${laatsteRegel(r.stderr)} | ${Math.round(ms / 1000)}s`)
}

export const tekstGelezen = new Set<string>() // files this chat read or changed as text: a Read of them is never answered with images
export const alleenBeeld = new Set<string>() // files this chat read as images only: a change waits for a Read of the lines
// What each file read as images added to the image counter (characters as text, as images): a Read of it as text afterwards takes
// that back, so an image the AI did not make do with is not counted as saved. Only what was added, so the part never goes below nought.
export const beeldGeteld = new Map<string, { voor: number; na: number }>()
export async function telBeeld($: EngineInterface, k: string, voor: number, na: number, actie: string) {
  const was = beeldGeteld.get(k) ?? { voor: 0, na: 0 }
  beeldGeteld.set(k, { voor: was.voor + voor, na: was.na + na })
  await tel($, voor, na, 'beeld-tel', actie)
}
export async function beeldTerug($: EngineInterface, k: string) {
  const g = beeldGeteld.get(k)
  beeldGeteld.delete(k)
  if (g && g.voor > g.na) await tel($, g.na, g.voor, 'beeld-tel', 'beeld-terug')
}

// MCP tools whose answer is used letter by letter in a next call: never as an image.
// With 'more as images' on, only tools that act stay text; lists, searches and page reads come as images too (the exact text is kept).
export const MCP_DOET = /tabs_|screenshot|computer|javascript|form_input|navigate|click|create|update|delete|write|publish|edit|send|upload/i
export const MCP_LETTERLIJK = /read_page|find|snapshot|tabs_|screenshot|computer|javascript|form_input|navigate|click|list|search|query|status|create|update|delete|write|publish|edit/i

  // Long output as one image of the text (beeld.ts says when). null: give the text as it is. `hoe` is for an output the plugin shortens:
  // `tegen`, the length of the shortened text that an image of the whole output must beat; `ingekort`, that shortened text, drawn and
  // counted in place of the whole output, which still goes to the file.
  export async function uitvoerBeeld($: EngineInterface, e: { agentId?: string; tool_use_id: string }, o: { stdout: string; stderr: string }, s: string, pad: string, lezen: boolean, erbij = 0, isOpdracht = false, hoe: { tegen?: number; ingekort?: string } = {}) {
    const te = hoe.ingekort ?? s
    if (!beeldwerkStaat.beeldAanNu || zelfuitStaat.vanzelf.uit.beeld || !magUitvoerBeeld(modelStaat.hoofdModelNu, e.agentId !== undefined, te.length, hulpModel.get(e.agentId ?? ''), beeldwerkStaat.beeldMeerNu || (isOpdracht && beeldwerkStaat.beeldUitvoerNu) ? beeldwerkStaat.beeldKeuzeNu : '') || beeldwerkStaat.tekenend >= 2) return null
    const merk = { ...padMerk(pad), ext: 'uitvoer' }
    const bron = pad.replace(/\.txt$/, '.beeld.txt')
    const tekst = `${UITVOER_KOP(pad)}\n${te}${o.stderr ? `\n[stderr]\n${o.stderr}` : ''}`
    await $.fs.write(pad, s)
    await $.fs.write(bron, tekst)
    const start = await $.clock.now().catch(() => 0)
    const stand = beeldStand(modelStaat.hoofdModelNu, e.agentId !== undefined, hulpModel.get(e.agentId ?? ''))
    beeldwerkStaat.tekenend++
    const r = await $.process
      .run([...((await pythonMetPIL($)) ?? ['python']), `${$.plugin.root}/hooks/beeld.py`, bron, '1', String(tekst.split('\n').length), stand, `${(await map($)).replaceAll('\\', '/')}/LeanMap/beeld-uit`, e.tool_use_id.replace(/[^\w-]/g, '').slice(-40)], {
        timeoutMs: 30_000,
        env: beeldEnv(modelVan(e.agentId)),
      })
      .catch(x => {
        telFout($, 'beeld-tekenen', 'uitvoer')(x) // whoever asked for the image gives the text instead and says nothing
        throw x
      })
      .finally(() => {
        beeldwerkStaat.tekenend--
      })
    const ms = (await $.clock.now().catch(() => 0)) - start
    const u = r.exitCode === 0 ? leesBeeldUit(r.stdout) : null
    const mdl = modelVan(e.agentId)
    const door = async (waarom: string, meer: Record<string, unknown> = {}) => {
      await beeldLog($, { k: 'door', ...merk, waarom, ms, ...meer })

      return null
    }
    const isTekens = r.exitCode === waarde<number>('GEEN_GLYPHS', mdl)
    if (!u && !isTekens) meldTeken($, 'uitvoer', r, ms)
    if (!u) return door(isTekens ? 'tekens' : 'fout', { exit: r.exitCode, melding: (r.stderr || r.stdout).trim().slice(-200) })
    if (u.volgende !== 0 || u.paginas.length !== 1) return door('past-niet', { tekens: te.length })
    if (!loontBeeld({ tekens: hoe.tegen ?? te.length, tokens: u.tokens + erbij / waarde<number>('TEKENS_PER_TOKEN', mdl) }, mdl)) return door('geen-winst', { tekens: te.length, tokens: u.tokens, erbij })
    const b = (await $.fs.read(u.paginas[0] as string, { as: 'bytes' })) as { base64: string }
    if (hoe.ingekort === undefined) reden('beeld', s.length) // a shortened output already has its reason
    await tel($, (te.length / waarde<number>('TEKENS_PER_TOKEN', mdl)) * 2.05, (u.tokens + waarde<number>('KOP_TOKENS', mdl) + erbij / waarde<number>('TEKENS_PER_TOKEN', mdl)) * 2.05, 'beeld-tel', 'beeld-uitvoer')
    await telSchade($, 'beeld', 1, 0).catch(() => undefined)
    alleenBeeld.add(padSleutel(pad))
    await beeldLog($, {
      k: 'gelezen',
      ...merk,
      bron: 'uitvoer',
      lezen,
      hulp: e.agentId !== undefined,
      model: e.agentId !== undefined ? hulpModel.get(e.agentId) : modelStaat.hoofdModelNu,
      stand,
      ...(hoe.ingekort !== undefined ? { ingekort: s.length } : hoe.tegen !== undefined ? { heel: hoe.tegen } : {}),
      eerste: 1,
      regels: u.regels,
      tekens: te.length,
      tokens: u.tokens,
      tekst: Math.ceil(te.length / waarde<number>('TEKENS_PER_TOKEN', mdl)),
      paginas: 1,
      kolommen: u.kolommen,
      volgende: 0,
      ms,
    })

    return { ...o, stdout: `data:image/png;base64,${b.base64}`, stderr: '', isImage: true }
  }
/** Who sends a message of the person: typed here, through Remote Control or by the program that runs the session. */
const PLAK_VAN = new Set(['composer', 'bridge', 'sdk'])
/**
 * A long message of the person while reading as images is on: the whole message goes to a file (the exact text, to read again), the
 * model gets its start and end with a note to Read the file, which the Read hook gives as images. Hooks/plak.ts says when.
 */
export async function plak<T extends { text: string; command?: unknown; isMeta?: unknown; origin?: { kind: string } }>($: EngineInterface, e: T): Promise<T> {
  if (!beeldwerkStaat.beeldAanNu || zelfuitStaat.vanzelf.uit.beeld || !beeldVoorModel(beeldwerkStaat.beeldKeuzeNu, modelStaat.hoofdModelNu, false) || e.command || e.isMeta || (e.origin && !PLAK_VAN.has(e.origin.kind))) return e
  const m = `${(await map($)).replaceAll('\\', '/')}/LeanMap/plak`
  const nu = Math.floor(await $.clock.now())
  const pad = `${m}/${(await chatId($).catch(() => '')) || 'chat'}-${nu}.txt`
  const tekst = plakTekst(e.text, pad, waarde<number>(waarde<boolean>('PLAK_VROEG', modelStaat.hoofdModelNu) ? 'PLAK_MIN' : 'PLAK_MIN_GROOT'))
  if (tekst === null) return e
  await $.fs.write(pad, e.text)
  beeldLog($, { k: 'plak', ...padMerk(pad), tekens: e.text.length, over: tekst.length })
  for (const x of await $.fs.list(m).catch(() => [])) if (x.kind === 'file' && isOudePlak(x.name, nu)) await $.fs.remove(`${m}/${x.name}`).catch(() => undefined)

  return { ...e, text: tekst }
}
/**
 * A long final report of a subagent to the main chat while reading as images is on: like a long pasted message (plak). The whole
 * report goes to a file, the main chat gets its start and end with a note to Read the file, which the Read hook gives as images and
 * counts there (with the extra request that Read costs). Not: a report for another subagent (its model may not read images), one
 * that is copied to other agents, and one the engine flagged. Every report's size goes to the log (numbers only).
 */
export async function verslag($: EngineInterface, e: { agentId: string; parentAgentId?: string; copiedTo?: readonly string[] }, r: { text?: unknown; warning?: unknown; consumed?: unknown }) {
  if (typeof r.text !== 'string' || r.consumed !== undefined) return null
  void logRegel($, { k: 'verslag', tekens: r.text.length, regels: r.text.split('\n').length, hoofd: e.parentAgentId === undefined ? 1 : 0 })
  if (e.parentAgentId !== undefined || (e.copiedTo?.length ?? 0) > 0 || r.warning !== undefined) return null
  if (!beeldwerkStaat.beeldAanNu || zelfuitStaat.vanzelf.uit.beeld || !beeldVoorModel(beeldwerkStaat.beeldKeuzeNu, modelStaat.hoofdModelNu, false)) return null
  const m = `${(await map($)).replaceAll('\\', '/')}/LeanMap/plak`
  const nu = Math.floor(await $.clock.now())
  const pad = `${m}/${(await chatId($).catch(() => '')) || 'chat'}-v${e.agentId.replace(/\W/g, '').slice(0, 8)}-${nu}.txt`
  const tekst = verslagTekst(r.text, pad, waarde<number>(waarde<boolean>('PLAK_VROEG', modelStaat.hoofdModelNu) ? 'PLAK_MIN' : 'PLAK_MIN_GROOT'))
  if (tekst === null) return null
  await $.fs.write(pad, r.text)
  beeldLog($, { k: 'verslag', ...padMerk(pad), tekens: r.text.length, over: tekst.length })
  for (const x of await $.fs.list(m).catch(() => [])) if (x.kind === 'file' && isOudePlak(x.name, nu)) await $.fs.remove(`${m}/${x.name}`).catch(() => undefined)

  return tekst
}
