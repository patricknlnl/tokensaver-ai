// Keeps a session working until a set time (doorwerk.ts): the file, the log and the push after a silence.
import type { EngineInterface } from 'claude-code'
import { beurtStaat } from './beurt'
import { logRegel } from './dagboek'
import { DUW, DUW_EN, PAUZE } from './doorwerk'
import { promptRegel } from './logboek'
import { map } from './map'
import { t as tr } from './taal'

// Doorwerken (doorwerk.ts), per session until a time: LeanMap/doorwerk-<session>.json holds { tot }.
export async function doorPad($: EngineInterface) {
  return `${await map($)}/LeanMap/doorwerk-${(await $.session.id()).replace(/[^\w-]/g, '').slice(0, 40)}.json`
}
export async function doorTot($: EngineInterface) {
  try {
    const o = JSON.parse(await $.fs.read(await doorPad($))) as { tot?: unknown }

    return typeof o.tot === 'number' && o.tot > (await $.clock.now()) ? o.tot : 0
  } catch {
    return 0
  }
}
export async function doorLog($: EngineInterface, regel: Record<string, unknown>) {
  const pad = `${await map($)}/LeanMap/doorwerk.jsonl`
  const oud = await $.fs.read(pad).catch(() => '')
  await $.fs.write(pad, `${oud.length > 5e5 ? oud.slice(oud.indexOf('\n', oud.length - 2e5) + 1) : oud}${JSON.stringify({ t: new Date(await $.clock.now()).toISOString(), sessie: await $.session.id(), ...regel })}\n`)
}
let duwTimer: { cancel: () => void } | null = null

// Shared with other files: read and set as doorduwStaat.<name>.
export const doorduwStaat = {
  duwen: 0,
}

export const stopDuw = () => {
  duwTimer?.cancel()
  duwTimer = null
}
export async function planDuw($: EngineInterface) {
  stopDuw()
  if ((await doorTot($)) === 0 || doorduwStaat.duwen >= 150) return
  duwTimer = $.clock.after(PAUZE, () =>
    void (async () => {
      duwTimer = null
      if (beurtStaat.bezig || (await doorTot($)) === 0) return
      doorduwStaat.duwen++
      await doorLog($, { k: 'duw', n: doorduwStaat.duwen }).catch(() => undefined)
      void logRegel($, promptRegel(undefined, 'duw', tr(DUW, DUW_EN).length))
      await $.prompt.submit({ text: tr(DUW, DUW_EN) })
    })().catch(() => undefined),
  )
}
