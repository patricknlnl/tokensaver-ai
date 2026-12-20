// The same output again. Measured over a week of chats (6 Dec 2026): 15% of all tool output over 800 characters was letter for
// letter an output the chat already had since its last compaction (a status asked again, a file shown again that did not change).
// Such an output is given as one short line instead; the whole text is kept in a file the line names.
import { waarde } from './tabel'

/** Shorter outputs are left alone: the line itself costs about 60 tokens. */
export const MIN_HERHAAL = waarde<number>('MIN_HERHAAL')

/** A fingerprint of the output: two 32-bit FNV-1a hashes and the length. Only fingerprints are kept, never the text. */
export const vingerafdruk = (s: string) => {
  let a = 0x811c9dc5
  let b = 0x01000193
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    a = Math.imul(a ^ c, 0x01000193)
    b = Math.imul(b ^ c, 0x5bd1e995) ^ (b >>> 15)
  }

  return `${(a >>> 0).toString(36)}${(b >>> 0).toString(36)}${s.length.toString(36)}`
}

/** What a chat or subagent saw since its last compaction: fingerprint -> how many times. */
export type Gezien = Map<string, number>

/** Is this output a repeat? Records it either way. */
export const isHerhaling = (g: Gezien, stdout: string, stderr: string): boolean => {
  if (stdout.length + stderr.length < waarde<number>('MIN_HERHAAL')) return false
  const v = vingerafdruk(`${stdout}\u0000${stderr}`)
  const n = g.get(v) ?? 0
  g.set(v, n + 1)

  return n > 0
}

export const HERHAAL_ZIN = (pad: string) =>
  `[tokensaver.ai: exactly the same output as an earlier command in this chat gave; nothing changed. Whole output: ${pad} (or run the command again ending with #full)]`
