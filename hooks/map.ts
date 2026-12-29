// The folders the plugin keeps its files in, the id of this chat, and the report that never holds up a hook.
import type { EngineInterface } from 'claude-code'
import { meld } from './meld'

// Shared with other files: read and set as mapStaat.<name>.
export const mapStaat = {
  // Asked for every tool of every chat and subagent: the folder and the on/off switch are remembered, not fetched each time.
  // Fifteen subagents started together asked them thousands of times at once; the plugin fell behind and their tool calls were aborted.
  mapNu: undefined as string | undefined,
}

export const pakketVan = (lokaal: string) => `${lokaal}/Packages/Claude_pzs8sxrjxfjjc/LocalCache/Local`
export async function map($: EngineInterface) {
  if (mapStaat.mapNu !== undefined) return mapStaat.mapNu
  const lokaal = await $.env.get('LOCALAPPDATA')
  if (lokaal) {
    // The desktop app from the Windows Store gets its own copy of this folder from Windows; a terminal sees the plain one. When the
    // app's copy exists, every surface uses it, so the credit, the settings and the counters are the same in both.
    const pakket = pakketVan(lokaal)
    // the same question the hook and the scripts ask (existsSync): is the folder there. Only a sure answer is remembered: when the
    // question itself failed (busy disk, time-out) the plain folder is used this once and the next call asks again, or this process
    // would keep its own credit file beside the one the hooks use.
    const isEr = await $.fs.stat(`${pakket}/LeanMap`).then(
      s => s.kind === 'dir',
      no => (/ENOENT$/.test(String((no as Error)?.message ?? '')) ? false : null),
    )
    if (isEr === null) return lokaal

    return (mapStaat.mapNu = isEr ? pakket : lokaal)
  }
  const huis = (await $.env.get('HOME')) ?? (await $.env.get('USERPROFILE')) ?? ''

  return (mapStaat.mapNu = `${huis}/.local/share`)
}
export async function bestand($: EngineInterface) {
  return `${await map($)}/LeanMap/off`
}
// The folder of meld.ts (meld.json, meld-uit, meld-gemeld). The map is remembered, so this costs no request.
export async function lmVan($: EngineInterface) {
  return `${await map($)}/LeanMap`
}
// A report never holds up or breaks the hook it comes from: it is not awaited, and its own failure is dropped.
export function meldVeilig($: EngineInterface, t: 'fout' | 'actie', plek: string, soort: string, regel?: string) {
  void lmVan($).then(l => meld($, l, t, plek, soort, regel)).catch(() => undefined)
}
export async function huisVan($: EngineInterface) {
  return (await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? ''
}
export async function chatId($: EngineInterface) {
  return (await $.session.id()).replace(/[^\w-]/g, '').slice(0, 40)
}
// Not a fault: the engine or the person stopped the step, or this way of running has no such call.
const GEEN_FOUT = /not available in this mode|stopped by the engine|\baborted$/
/** Per place the step that began last: when the engine stops a hook that takes too long, this is where it hung. */
export const laatsteStap = new Map<string, string>()
/** The `.catch` of a step whose failure stops nothing: the work goes on, and the report says which step failed and why. */
export function telFout($: EngineInterface, plek: string, stap: string) {
  laatsteStap.set(plek, stap)
  return (x: unknown): undefined => {
    const tekst = x instanceof Error ? x.message : String(x)
    if (!GEEN_FOUT.test(tekst.trim())) meldVeilig($, 'fout', plek, stap, `${x instanceof Error ? x.name : 'stil'}: ${tekst}`)
    return undefined
  }
}
