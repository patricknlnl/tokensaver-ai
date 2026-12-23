// The tool list each chat carries: which tools wait behind ToolSearch, and when a chat may change its list.
import type { EngineInterface } from 'claude-code'
import { goedkoop, koud } from './begin'
import { beurtStaat } from './beurt'
import { beeldLog } from './dagboek'
import { map } from './map'
import { uitVoor } from './open'
import { leegLijst } from './spaar'
import type { Lijst } from './spaar'
import { waarde } from './tabel'
import { warmhoudStaat } from './warmhoud'

// The tool list each loop holds, and what it is without the saver: each tool's description as the engine wrote it (`maat`), the tools the engine
// itself puts behind ToolSearch (`motorLui`), those only the saver puts there (`onsLui`), and how much shorter the saver made a description (`korter`).
export const maat = new Map<string, number>()
export const motorLui = new Set<string>()
export const onsLui = new Set<string>()
export const korter = new Map<string, number>()
export const lijsten = new Map<string, Lijst>() // loop ('' the main chat) -> its list
// loop -> Reads of a pasted message or of the memory file not charged yet: each is a request that would not have been made without the saver
export const extraRonde = new Map<string, number>()
export const lijstGelogd = new Map<string, number>() // loop -> the tokens its shorter list saves, as last written in the log book
export const lijstVan = (draad: string, isVork: boolean) => {
  let l = lijsten.get(draad)
  if (l) return l
  l = leegLijst(isVork)
  lijsten.set(draad, l)
  // a long chat starts many subagents: the oldest finished ones go, never the main chat
  if (lijsten.size > 300)
    for (const k of lijsten.keys())
      if (k !== '') {
        lijsten.delete(k)
        break
      }

  return l
}
// A ToolSearch call loaded these tools into this loop: from then on they are there in full. One that loaded only tools the saver alone had put
// behind ToolSearch made an extra request, charged at the loop's next one.
export const merkGeladen = (draad: string, gevonden: readonly unknown[]) => {
  const l = lijsten.get(draad)
  if (!l) return
  let isNieuw = false
  let isMotor = false
  for (const x of gevonden) {
    if (typeof x !== 'string') continue
    if (motorLui.has(x)) isMotor = true
    else if (onsLui.has(x) && !l.geladen.has(x)) {
      l.geladen.add(x)
      isNieuw = true
    }
  }
  if (isNieuw && !isMotor) l.rondes++
}

// Shared with other files: read and set as toollijstStaat.<name>.
export const toollijstStaat = {
  // Which tool list this chat has; kept in a file, because a resumed chat sends the list it recorded.
  opnieuw: false,
  // Beta, off unless LeanMap/denkweg holds 1. The chat carries all its earlier thinking along in every request. The engine drops it
  // when a tool description changes with breakPromptCache, at the price of the whole cache. After a silence of over an hour the cache
  // is gone anyway, so then one description gets or loses a short tail (d in the lui file) and the next request goes out without the old thinking.
  denkBreek: false,
}

async function luiPad($: EngineInterface) {
  return `${await map($)}/LeanMap/lui-${(await $.session.id()).replace(/[^\w-]/g, '').slice(0, 40)}.json`
}
export async function leesLui($: EngineInterface) {
  try {
    const o = JSON.parse(await $.fs.read(await luiPad($))) as { t?: unknown; klaar?: unknown; d?: unknown }

    return { t: Number.isFinite(o.t) ? (o.t as number) : 0, klaar: o.klaar === true, d: o.d === true }
  } catch {
    return { t: 0, klaar: false, d: false }
  }
}
async function schrijfLui($: EngineInterface, t: number, klaar: boolean, d: boolean) {
  await $.fs.write(await luiPad($), JSON.stringify({ t, klaar, ...(d ? { d: true } : {}) }))
}
export async function zetLui($: EngineInterface, klaar: boolean) {
  await schrijfLui($, await $.clock.now(), klaar, (await leesLui($)).d)
}
let denkBij = 0 // the last request the tail was turned for: once per silence
export async function misschienDenk($: EngineInterface) {
  if (beurtStaat.bezig || (await uitVoor($, 'begin'))) return
  if ((await $.fs.read(`${await map($)}/LeanMap/denkweg`).catch(() => '')).trim() !== '1') return
  const { t, klaar, d } = await leesLui($)
  const laatst = Math.max(t, warmhoudStaat.laatste?.at ?? 0)
  const nu = await $.clock.now()
  if (laatst === denkBij || !koud(nu, laatst)) return
  const ctx = (await $.session.usage()).context.tokens
  if (ctx === undefined || ctx < waarde<number>('DENK_MIN')) return
  denkBij = laatst
  toollijstStaat.denkBreek = true
  await schrijfLui($, t, klaar, !d)
  $.ui.invalidate('tool.describe')
  beeldLog($, { k: 'denkweg', ctx, stil: Math.round((nu - laatst) / 60000) })
}
// A change asked for now is sent with the next turn, so this looks at the end of a turn and while the chat is quiet.
export async function misschien($: EngineInterface) {
  if (toollijstStaat.opnieuw || beurtStaat.bezig || (await uitVoor($, 'begin'))) return
  const { t, klaar } = await leesLui($)
  // a pause kept warm (warm.ts) is no cold moment: the cache still stands, and a shorter list would have it all written again
  if (!klaar && goedkoop(await $.clock.now(), Math.max(t, warmhoudStaat.laatste?.at ?? 0), (await $.session.usage()).context.tokens, beurtStaat.gecompact)) await nieuweLijst($)
}
export async function hervat($: EngineInterface) {
  if ((await leesLui($)).klaar) {
    toollijstStaat.opnieuw = true // the same short list as before this resume
    $.ui.invalidate('tool.describe')
  } else if ((await $.session.turns()) === 0) await zetLui($, true)
  else await misschien($)
}
export async function nieuweLijst($: EngineInterface) {
  toollijstStaat.opnieuw = true
  $.ui.invalidate('tool.describe')
  await zetLui($, true)
}
