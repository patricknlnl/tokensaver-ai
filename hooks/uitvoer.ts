// The kept outputs of this chat, and whether the AI looked into what was left out.
import type { EngineInterface } from 'claude-code'
import type { Gezien } from './herhaal'
import { telSchade } from './zelfuit'

export const bewaard = new Map<string, boolean>() // kept outputs of this chat -> the AI looked into the rest after all
export const uitGezien = new Map<string, Gezien>() // chat or subagent -> fingerprints of the shell output it had since its last compaction
export const BEWAARD = /LeanMap[\\/]+uit[\\/]+([\w-]{1,40})\.txt/g
export async function keekTerug($: EngineInterface, naam: string) {
  if (bewaard.get(naam) !== false) return
  bewaard.set(naam, true)
  await telSchade($, 'kort', 0, 1)
}
