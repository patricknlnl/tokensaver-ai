// The hook that draws the settings pane: reads its data and hands them to the tab that is open.
import type { On } from 'claude-code'
import { paneelBouw } from './paneel-bouw'
import { paneelGegevens } from './paneel-gegevens'
import { meldVeilig } from './map'
import { totStop } from './rij'
import { tabDelen } from './tab-delen'
import { tabInstellingen } from './tab-instellingen'
import { tabOverzicht } from './tab-overzicht'
import { tabVerbruik } from './tab-verbruik'

export const haakPaneel = (on: On): void => {
  // The settings page: three tabs, so each screen answers one question. Overzicht: what did it save and how is it set.
  // Instellingen: the switches. Verbruik: where the numbers come from. The AI only proposes, the person applies.
  // The id stands here in full (PANEEL in paneelstand.ts): Claude Code reads it from this file, and not from an import, to know which pane this hook is for.
  on('ui.render', { component: 'Pane', requestId: 'tokensaver-instellingen' }, async ($, e, next) => totStop(next.signal, async () => {
    const g = await paneelGegevens($, e)
    const b = paneelBouw($, g)
    if (g.p.tab === 'instellingen') return tabInstellingen($, g, b)
    if (g.p.tab === 'delen') return tabDelen($, g, b)
    if (g.p.tab === 'verbruik') return tabVerbruik($, g, b)

    return tabOverzicht($, g, b)
  })).catch(async ($, e, next) => {
    meldVeilig($, 'fout', 'ui.paneel', next.error.kind, next.error.message ?? '')
    return next(e)
  })
}
