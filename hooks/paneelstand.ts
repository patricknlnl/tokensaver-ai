// The settings pane from outside: its state, opening it, asking it to draw again, and timing how long it loads.
import { atom, read, update } from 'claude-code'
import type { EngineInterface } from 'claude-code'
import type { Paneel } from '../types'
import { logRegel } from './dagboek'
import { t as tr } from './taal'

export const PANEEL = 'tokensaver-instellingen'
const LEEGPANEEL: Paneel = { tik: 0, tab: 'overzicht', bezig: false, advies: null, melding: '' }
const paneel = atom({ plugin: 'tokensaver-ai', key: 'paneel' } as const, LEEGPANEEL, { shape: 'paneel-2' })
// The engine reads an atom only in the file that names it: other files read and set it through these.
export async function leesPaneel($: EngineInterface): Promise<Paneel> {
  return read($, paneel)
}
export async function zetPaneel($: EngineInterface, f: (x: Paneel) => Paneel): Promise<unknown> {
  return update($, paneel, f)
}
// One pane per id: opening an id that is open already only gives it its title again, and it stays where it stood, also behind another
// pane or closed by the app's own mark. So a pane that is still open is closed first: the open after it is a new one, seated in front as
// the first was. Until 0.61.1 "Settings" sometimes did nothing while something else stood on the right.
// When the settings were asked to open (ms), for the time until the first render: the log book's k:'paneel' line (vanOpen).
let paneelGevraagd = 0
/** How long the settings took to load, per step (ms): only when slow (PANEEL_TRAAG) or the first render after opening, so a pane
 * that redraws often does not fill the log book. */
const PANEEL_TRAAG = 300
export async function paneelMeter($: EngineInterface) {
  const begin = await $.clock.now().catch(() => 0)
  let vorige = begin
  const stappen: Record<string, number> = {}

  return {
    stap: async (naam: string) => {
      const nu = await $.clock.now().catch(() => vorige)
      stappen[naam] = nu - vorige
      vorige = nu
    },
    log: async (tab: string) => {
      const ms = vorige - begin
      const vanOpen = paneelGevraagd > 0 ? begin - paneelGevraagd : undefined
      paneelGevraagd = 0
      if (ms < PANEEL_TRAAG && vanOpen === undefined) return
      await logRegel($, { k: 'paneel', tab, ms, ...(vanOpen !== undefined ? { vanOpen } : {}), stappen })
    },
  }
}
export async function openPaneel($: EngineInterface) {
  paneelGevraagd = await $.clock.now().catch(() => 0)
  await update($, paneel, p => ({ ...p, tik: p.tik + 1, melding: '' }))
  const isOpen = await $.ui.panes().then(l => l.some(p => p.id === PANEEL), () => false)
  if (isOpen) await $.ui.close({ id: PANEEL }).catch(() => undefined)

  return $.ui.open({ id: PANEEL, title: tr('tokensaver.ai instellingen', 'tokensaver.ai settings'), closeOnEscape: true })
}
export const geenPaneel = () => tr('Hier kan geen paneel open; gebruik /tokensaver hulpmodel ... en /tokensaver hulpdenken ...', 'No panel can open here; use /tokensaver subagent-model ... and /tokensaver subagent-thinking ...')
// an open pane draws itself again only on a click or when asked: after a booking it is asked, at most once per 10 s
let paneelGetekend = 0
export function tekenPaneel($: EngineInterface) {
  void $.clock.now().then(nu => {
    if (nu - paneelGetekend < 10_000 && nu >= paneelGetekend) return
    paneelGetekend = nu
    $.ui.invalidate('ui.render')
  }).catch(() => undefined)
}
// The pane does not wait for the check of credit and licence (node, about a second each time the credit file changed): after the
// first draw it shows the last answer when the new one takes longer than 150 ms, and draws again once the new one differs. Display only.
const snelWaarde = new Map<string, unknown>()
export async function snel<T>($: EngineInterface, naam: string, f: () => Promise<T>): Promise<T> {
  const p = f().then(v => {
    const oud = snelWaarde.get(naam)
    snelWaarde.set(naam, v)
    const vorm = (x: unknown) => JSON.stringify(x instanceof Set ? [...(x as Set<unknown>)].sort() : x)
    if (oud !== undefined && vorm(oud) !== vorm(v)) $.ui.invalidate('ui.render')

    return v
  })
  if (!snelWaarde.has(naam)) return p
  const oud = snelWaarde.get(naam) as T

  return Promise.race([p, $.clock.sleep(150).then(() => oud, () => oud)])
}
