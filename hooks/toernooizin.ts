// Decides whether the tournament sentence goes into the system prompt, and logs each change.
import type { EngineInterface } from 'claude-code'
import { lees } from './aanuit'
import { logRegel } from './dagboek'
import { leesToernooi } from './keuzes'
import { soort as logSoort } from './logboek'
import { chatId, map } from './map'
import { modelStaat } from './model'
import { magHier } from './open'
import { welkNiveau } from './toernooi'
import type { Zin } from './toernooi'

export async function zinNu($: EngineInterface): Promise<Zin> {
  if ((await lees($)) || !(await leesToernooi($)) || !(await magHier($, 'toernooi'))) return { aan: false, denk: '', bron: 'uit' }
  const m = await map($)
  const n =
    modelStaat.hoofdDenk !== null
      ? { denk: modelStaat.hoofdDenk, bron: 'stap' as const }
      : await welkNiveau([
          ['env', () => $.env.get('CLAUDE_CODE_EFFORT_LEVEL')],
          ['chat', async () => $.fs.read(`${m}/LeanMap/denk-${await chatId($)}`)],
          ['vorige', () => $.fs.read(`${m}/LeanMap/laatstedenk`)],
          ['settings', () => $.settings.read({ key: 'effortLevel' })],
        ])

  return { aan: n.denk === 'max', ...n }
}

// Shared with other files: read and set as toernooizinStaat.<name>.
export const toernooizinStaat = {
  // One log line per change, not one per message: whether the plugin put the sentence in, at which level, where that level came
  // from, and (stond: 1) whether the sections the engine gave already held the sentence. With "aan": 0 the sections go on as they
  // came, so a sentence that stood there stays in the prompt: measured on 9 Dec 2026, when the log said off and on again while the
  // cache showed that the prompt had not changed.
  zinGelogd: '',
}

export function logZin($: EngineInterface, z: Zin, stond: boolean) {
  const s = `${z.aan ? 1 : 0}|${z.denk}|${z.bron}|${stond ? 1 : 0}`
  if (s === toernooizinStaat.zinGelogd) return
  toernooizinStaat.zinGelogd = s
  void logRegel($, { k: 'zin', aan: z.aan ? 1 : 0, ...(z.denk ? { denk: logSoort(z.denk, 12) } : {}), bron: z.bron, ...(stond ? { stond: 1 } : {}) })
}
