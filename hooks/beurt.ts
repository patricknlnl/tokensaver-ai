// What is known of the turn that runs: busy or not, just compacted, and the number of requests per chat or subagent.
import type { Spoor } from './samen'

// Shared with other files: read and set as beurtStaat.<name>.
export const beurtStaat = {
  gecompact: false,
  bezig: false, // a turn runs: a message typed now joins it
}

export const stappen = new Map<string, number>() // chat or subagent -> its number of requests so far
export const beurtBegin = new Map<string, number>() // chat or subagent -> its number of requests when its turn began
export const sporen = new Map<string, Spoor>() // chat or subagent -> its last request with a shell command (samen.ts)
