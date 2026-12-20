// More per request: every request reads the whole chat again. In a week (5 Dec 2026) a quarter of all that re-reading was in a
// request with one shell command right after another such request, mostly reading commands (grep, sed, cat), most of it in subagents.
// After a row of such requests the model gets one short line to take the next reads together.

/** What one chat or subagent did in its last request with a shell command. */
export type Spoor = { stap: number; calls: number; leest: boolean; reeks: number; rustTot: number }
import { waarde } from './tabel'

/** The line comes on the third request in a row with one reading command. */
export const SAMEN_N = waarde<number>('SAMEN_N')
/** After the line, this many requests without it. */
export const SAMEN_RUST = waarde<number>('SAMEN_RUST')
export const SAMEN_ZIN =
  'tokensaver.ai: this is the third request in a row with one read-only command, and every request reads the whole chat again. ' +
  'When you can see the next reads coming (more grep, sed or cat of the same files), put them in one command, or several calls in one message.'

/** At each shell call; stap counts the requests of this chat or subagent, leest says the command only reads. */
export const samen = (s: Spoor | undefined, stap: number, leest: boolean): { s: Spoor; zeg: boolean } => {
  // a second call in the same request: that request took more together, the row is broken
  if (s && s.stap === stap) return { s: { ...s, calls: s.calls + 1, reeks: 0 }, zeg: false }
  const door = s !== undefined && s.stap === stap - 1 && s.calls === 1 && s.leest
  const reeks = door ? s.reeks + 1 : 0
  const rustTot = s?.rustTot ?? 0
  const zeg = leest && reeks + 1 >= waarde<number>('SAMEN_N') && stap >= rustTot

  return { s: { stap, calls: 1, leest, reeks, rustTot: zeg ? stap + waarde<number>('SAMEN_RUST') : rustTot }, zeg }
}
