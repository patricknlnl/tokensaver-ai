// Which model and thinking level the main chat and each subagent run on, and what a compaction costs on it.
import type { EngineInterface } from 'claude-code'
import { kosten } from './geld'
import { chatId, map } from './map'
import { waarde } from './tabel'
import { GEEN_NIVEAU, isNiveau } from './toernooi'

export const verlaagd = new Map<string, string>() // subagent -> the model it was asked on

// Shared with other files: read and set as modelStaat.<name>.
export const modelStaat = {
  hoofdModelNu: '', // the model the main chat's last request ran on
  // The level the main chat's last request went out at: null before its first request in this process, '' without a level.
  // The system prompt is made before a turn's requests, so a change of level counts from the next message.
  hoofdDenk: null as string | null,
}

// Right after a (re)start no request has been answered yet: the model is asked from the session, so images and the
// cost of a compaction do not wait for the first answer. The first answered request sets the exact name.
export async function zorgModel($: EngineInterface) {
  if (modelStaat.hoofdModelNu) return
  const m = (await $.session.model().catch(() => '')).toLowerCase()
  const naam = waarde<string>('VOLLE_NAAM', m)
  if (!modelStaat.hoofdModelNu && naam) modelStaat.hoofdModelNu = /^claude-[\w-]+$/.test(m) ? m : naam
}
export const zelfLager = new Map<string, string>() // subagent the AI itself asked on a cheaper model -> the main chat's model
export const vrij = new Set<string>() // forks and teammates: they think as they were asked
export function zieDenk($: EngineInterface, effort: unknown) {
  const d = isNiveau(effort) ? effort : ''
  if (d === modelStaat.hoofdDenk) return
  modelStaat.hoofdDenk = d
  // kept for the first message after a restart of this chat (denk-<chat>; GEEN_NIVEAU for a request without a level) and for the
  // first message of the next chat (laatstedenk): both messages are made before any request of their own
  void map($)
    .then(async m => {
      if (d) await $.fs.write(`${m}/LeanMap/laatstedenk`, d).catch(() => undefined)
      const chat = await chatId($)
      if (chat) await $.fs.write(`${m}/LeanMap/denk-${chat}`, d || GEEN_NIVEAU)
    })
    .catch(() => undefined)
}
export const hulpModel = new Map<string, string>() // subagent -> the model its last request ran on
export const modelVan = (draad?: string) => (draad === undefined || draad === '' ? modelStaat.hoofdModelNu : (hulpModel.get(draad) ?? ''))
// What a compaction's own request cost, on the model of the loop (the engine reports its counts without the model).
export const compactKost = (draad: string, u: { input_tokens: number; output_tokens: number; cache_read_input_tokens: number; cache_creation_input_tokens: number }) => {
  const model = modelVan(draad)

  return model ? kosten(model, { ...u, model }) : null
}
