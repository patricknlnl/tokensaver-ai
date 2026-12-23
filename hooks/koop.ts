// The buy page and its ticket, and the fresh balance while the settings pane is open.
import type { EngineInterface } from 'claude-code'
import { KOOP } from './adres'
import { vandaag } from './getallen'
import { tegoedPad } from './krediet'
import { BETALEN_AAN } from './licentie'
import { PANEEL } from './paneelstand'
import { haalStand, overzichtArg } from './server'
import { t as tr, taal } from './taal'

// Shared with other files: read and set as koopStaat.<name>.
export const koopStaat = {
  // The ticket per account (tegoed.mjs kaartje), added to the buy address as k; empty when none could be had (then no k, never an error).
  koopTicket: '',
  paneelVerversen: null as { cancel: () => void } | null,
}

/** The buy page in the language the plugin speaks (the shop would otherwise follow the browser's language). */
// The ticket per account (tegoed.mjs kaartje), added to the buy address as k; empty when none could be had (then no k, never an error).
export const koopAdres = () => `${KOOP}?taal=${taal()}&van=plugin${koopStaat.koopTicket ? `&k=${encodeURIComponent(koopStaat.koopTicket)}` : ''}` // van=plugin: the server counts buy clicks from the plugin apart from the site's
/** The buy page in the browser; where that cannot open (Claude Code 2.1.345 refuses $.ui.browse), its address on the clipboard of
 * the surface that was pressed and in a toast. The panel also draws the address as a Link, which every surface opens itself. */
export async function koop($: EngineInterface, surface?: string) {
  // the desktop app on 2.1.345 never answered: no browser, no toast (13 Dec). So at most two seconds, then the copy and the toast.
  const r = await Promise.race([
    Promise.resolve()
      .then(() => $.ui.browse({ url: koopAdres() }))
      .catch(() => null),
    $.clock.sleep(2000).then(
      () => null,
      () => null,
    ),
  ])
  if (r?.isOpened) return
  const kop = await $.ui.copy({ text: koopAdres(), ...(surface ? { surface } : {}) } as Parameters<typeof $.ui.copy>[0]).then(r => !!(r as { isCopied?: boolean })?.isCopied, () => false)
  $.ui.toast(
    kop
      ? tr(`Open ${koopAdres()} in je browser (het adres staat op je klembord).`, `Open ${koopAdres()} in your browser (the address is on your clipboard).`)
      : tr(`Open ${koopAdres()} in je browser.`, `Open ${koopAdres()} in your browser.`),
  )
}
/** The buy ticket for this account: asked once the balance is known, and again while it is missing. Failure leaves it empty. */
// One ask at a time and at most one a minute: a server without the route, or one that refuses, is not asked again at every render.
let kaartjeBezig = false
let kaartjeNa = 0
export async function haalKaartje($: EngineInterface, opnieuw = false) {
  if (koopStaat.koopTicket || !BETALEN_AAN || kaartjeBezig) return
  const nu = await $.clock.now()
  if (!opnieuw && nu < kaartjeNa) return
  kaartjeBezig = true
  kaartjeNa = nu + 60_000
  try {
    const pad = await tegoedPad($)
    const r = await $.process.run(['node', `${$.plugin.root}/hooks/tegoed.mjs`, 'kaartje', pad, await vandaag($), ...(await overzichtArg($))], { timeoutMs: 60_000 }).catch(() => null)
    const m = /"kaartje"\s*:\s*"([A-Za-z0-9_-]{1,40})"/.exec(r?.stdout ?? '')
    if (m) koopStaat.koopTicket = m[1] ?? ''
  } catch {
  } finally {
    kaartjeBezig = false
  }
}
/** While the settings pane is open: the balance once a minute (and the ticket while missing). Stops at the first minute the pane is shut. */
export function paneelTikken($: EngineInterface): void {
  koopStaat.paneelVerversen = $.clock.after(60_000, async () => {
    koopStaat.paneelVerversen = null
    const open = await $.ui.panes().then(l => l.some(q => q.id === PANEEL), () => false)
    if (!open) return
    await haalStand($).catch(() => undefined)
    if (!koopStaat.koopTicket) await haalKaartje($)
    // a redraw during the wait above may have started the next round already: a second clock here would double them every minute
    if (!koopStaat.paneelVerversen) paneelTikken($)
  })
}
