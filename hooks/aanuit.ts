// Reads the one on/off switch of the saver, for all chats.
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import { bestand } from './map'

// One switch for all chats: LeanMap/off holds "1" when the saver is off. The kaart hook reads the same file.
const uit = atom({ plugin: 'tokensaver-ai', key: 'uit' } as const, false)
// The engine reads an atom only in the file that names it: other files read and set it through these.
export async function leesUit($: EngineInterface): Promise<boolean> {
  return read($, uit)
}
export async function zetUit($: EngineInterface, f: (x: boolean) => boolean): Promise<unknown> {
  return update($, uit, f)
}

// Shared with other files: read and set as aanuitStaat.<name>.
export const aanuitStaat = {
  uitNu: undefined as boolean | undefined,
}

// The switch as the file has it now: at the start, at every message of the user, at the command and every ten seconds.
export async function leesVers($: EngineInterface) {
  try {
    aanuitStaat.uitNu = (await $.fs.read(await bestand($))).trim() === '1'
  } catch {
    aanuitStaat.uitNu = false
  }

  return aanuitStaat.uitNu
}
// The switch as last read: no call to the host, so a flood of tools does not wait on it.
export async function lees($: EngineInterface) {
  return aanuitStaat.uitNu ?? leesVers($)
}
