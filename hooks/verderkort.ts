// What the engine sends again after a compaction, made shorter or given as an image.
import type { EngineInterface } from 'claude-code'
import { lees } from './aanuit'
import { beeldVoorModel } from './beeld'
import { beeldwerkStaat } from './beeldwerk'
import { schoonNaam } from './begin'
import { beeldLog, logRegel } from './dagboek'
import { chatId, map } from './map'
import { modelStaat } from './model'
import { krapUitslagen, leesNaSamen } from './nasamen'
import type { Rij } from './nasamen'
import { uitVoor } from './open'
import { waarde } from './tabel'
import { isVanzelfUit } from './zelfuit'

// Shared with other files: read and set as verderkortStaat.<name>.
export const verderkortStaat = {
  naSamenNu: 0 as 0 | 1 | 2, // nasamen.ts: the main chat was just compacted, so what the engine says again may be much shorter
}

// Beta, off unless LeanMap/samenvatbeeld holds 1: a summary made on a model that reads images is kept as a file. The chat carries its first part and one line to Read the rest, which comes back as images.
let samenvatN = 0
export async function samenvatBeeld<T extends { skip?: unknown }>($: EngineInterface, e: { trigger: string; agentId?: string }, r: T): Promise<T> {
  try {
    if (e.trigger === 'precompute' || r.skip !== undefined || e.agentId) return r
    // Fable, and Opus where the person chose images for Opus too (LeanMap/beeld holds 2); the model is known here (zorgModel)
    if (!beeldVoorModel(beeldwerkStaat.beeldMeerNu ? beeldwerkStaat.beeldKeuzeNu : '', modelStaat.hoofdModelNu, false)) return r
    const m = (await map($)).replaceAll('\\', '/')
    if ((!beeldwerkStaat.beeldMeerNu && (await $.fs.read(`${m}/LeanMap/samenvatbeeld`).catch(() => '')).trim() !== '1') || !beeldwerkStaat.beeldAanNu || (await lees($)) || (await isVanzelfUit($, 'beeld'))) return r
    const oud = r as unknown as { messages?: { role: string; text: string; toolUses: unknown[] }[] }
    const i = oud.messages?.findIndex(b => b.role === 'user' && typeof b.text === 'string' && b.text.length >= waarde<number>('SAMENVATTING_MIN')) ?? -1
    if (!oud.messages || i < 0) return r
    const samenvatting = oud.messages[i].text
    const chat = (await chatId($).catch(() => '')).slice(0, 8) || 'chat'
    samenvatN++
    const pad = `${m}/LeanMap/geheugen/samenvatting-${chat}-${samenvatN}.txt`
    await $.fs.write(pad, samenvatting)
    const nieuw = { role: 'user', toolUses: [] as unknown[], text: `${samenvatting.slice(0, waarde<number>('SAMENVATTING_KOP'))}\n\n[tokensaver.ai: the rest of this summary is kept in ${pad} . Read that file whole, once, before you continue: it comes back as images.]` }
    await beeldLog($, { k: 'samenvatbeeld', was: samenvatting.length, nu: nieuw.text.length })
    return { ...r, messages: oud.messages.map((b, j) => (j === i ? nieuw : b)) }
  } catch {
    return r
  }
}

// nasamen.ts: sets how short the engine's lists come back; at 2 (trial) long tool results in the messages the engine kept get short too, the whole in a file.
export async function naSamenKort<T extends { skip?: unknown }>($: EngineInterface, e: { trigger: string; agentId?: string }, r: T): Promise<T> {
  if (r.skip !== undefined || e.agentId) return r
  try {
    const m = (await map($)).replaceAll('\\', '/')
    const stand = (await uitVoor($, 'begin')) ? 0 : leesNaSamen(await $.fs.read(`${m}/LeanMap/nasamen`).catch(() => ''))
    if (e.trigger !== 'precompute') verderkortStaat.naSamenNu = stand
    const oud = r as unknown as { messages?: Rij[] }
    if (stand !== 2 || !oud.messages) return r
    const k = krapUitslagen(oud.messages, id => `${m}/LeanMap/uit/na-${schoonNaam(id)}.txt`)
    if (k.weg <= 0) return r
    for (const [pad, heel] of Object.entries(k.los)) await $.fs.write(pad, heel)
    await logRegel($, { k: 'nasamen', wat: 'uitslagen', n: Object.keys(k.los).length, weg: k.weg })

    return { ...r, messages: k.rij }
  } catch {
    return r
  }
}
