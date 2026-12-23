// Trial cache5m, off unless LeanMap/cache5m holds 1: at the start of a main session the plugin sets the prompt cache to five minutes.
// A five-minute write costs 1.25 times the input price instead of 2, but the cache lapses in a pause over five minutes. The mark
// TOKENSAVER_CACHE5M keeps the lifetime there was before, so that a reload knows the setting is its own.
import type { EngineInterface } from 'claude-code'

/** LeanMap/cache5m: on only for exactly 1. */
export const isAan = (t: string) => t.trim() === '1'
/** A lifetime the engine knows; '' when unknown. */
export const wasTtl = (t: string | undefined) => (t === '1h' || t === '5m' ? t : '')
const isGezet = (t: string | undefined) => t !== undefined && t !== ''
/** Why nothing is set at session start, '' when the plugin may set 5m. 'al-gezet': the plugin's own setting from before a reload. */
export const beslisCache5 = (o: { hoofd: boolean; warm: number; ttl?: string; forceer?: string; merk?: string }) => {
  if (!o.hoofd) return 'geen-hoofd'
  if (o.merk !== undefined) return o.ttl === '5m' ? 'al-gezet' : 'eigen-keuze'
  if (o.warm === 0) return 'warm-uit'

  return isGezet(o.ttl) || isGezet(o.forceer) ? 'eigen-keuze' : ''
}
export type Cache5 = { eigen5: boolean; gezet: boolean; was: string; reden: string }

// A set that the engine denies comes back with `deny` (vensterkeus.ts zetVenster); a throw counts as denied too.
const gelukt = async (p: Promise<unknown>) => {
  try {
    return !(((await p) as { deny?: unknown } | undefined)?.deny)
  } catch {
    return false
  }
}
/** Sets 5m at a main session's start when the switch is on and nobody else chose a lifetime; the mark goes in after it. */
export async function zetCache5($: EngineInterface, hoofd: boolean, warm: number): Promise<Cache5> {
  const ttl = await $.env.get('CLAUDE_CODE_PROMPT_CACHE_TTL').catch(() => undefined)
  const merk = await $.env.get('TOKENSAVER_CACHE5M').catch(() => undefined)
  const forceer = await $.env.get('FORCE_PROMPT_CACHING_5M').catch(() => undefined)
  const reden = beslisCache5({ hoofd, warm, ttl, forceer, merk })
  if (reden === 'al-gezet') return { eigen5: true, gezet: false, was: wasTtl(merk), reden }
  if (reden !== '') return { eigen5: false, gezet: false, was: wasTtl(ttl), reden }
  // the lifetime before, as the engine reports it; absent before the first answer of the session
  const kas = await $.session.usage().then(u => u.promptCache, () => undefined)
  const was = wasTtl(kas?.ttl)
  // the chat already has a live cache (a plugin reload in a running chat): changing the lifetime now would write it all again
  if (kas?.isWarm === true) return { eigen5: false, gezet: false, was, reden: 'al-bezig' }
  if (!(await gelukt($.env.set('CLAUDE_CODE_PROMPT_CACHE_TTL', '5m')))) return { eigen5: false, gezet: false, was, reden: 'geweigerd' }
  if (!(await gelukt($.env.set('TOKENSAVER_CACHE5M', was)))) {
    await gelukt($.env.set('CLAUDE_CODE_PROMPT_CACHE_TTL', undefined))

    return { eigen5: false, gezet: false, was, reden: 'geweigerd' }
  }

  return { eigen5: true, gezet: true, was, reden: '' }
}
