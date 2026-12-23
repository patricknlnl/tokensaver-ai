// Looks for a newer version of the plugin and installs it.
import type { EngineInterface } from 'claude-code'
import { VERSIE } from './adres'
import { dagVan } from './getallen'
import { map } from './map'
import { t as tr } from './taal'
import { leesNieuwste, leesStand, versieTekst } from './versie'

// A newer version on the website: looked up at the start of a chat and of a turn, at most once an hour. The plugin then installs it
// itself with Claude Code's own plugin update (one try per version per day) and tells each open chat once how to load it: a running
// chat keeps the version it started with until /reload-plugins or a restart. When installing fails, the old toast with the button stays.
export async function versiePad($: EngineInterface) {
  return `${await map($)}/LeanMap/versie.json`
}
export async function eigenVersie($: EngineInterface) {
  try {
    const v = (JSON.parse(await $.fs.read(`${$.plugin.root}/.claude-plugin/plugin.json`)) as { version?: unknown }).version

    return typeof v === 'string' ? v : ''
  } catch {
    return ''
  }
}
let versieBezig = false
let herlaadGemeld = ''
export async function kijkVersie($: EngineInterface) {
  if (versieBezig) return
  versieBezig = true
  try {
    const nu = await $.clock.now()
    const dag = dagVan(nu)
    const ruw = await $.fs.read(await versiePad($)).catch(() => '')
    const st = leesStand(ruw)
    let meer: { t?: unknown; gezet?: unknown; poging?: unknown } = {}
    try {
      meer = JSON.parse(ruw) as typeof meer
    } catch {
      // no file yet
    }
    let t = typeof meer.t === 'number' ? meer.t : 0
    let gezet = typeof meer.gezet === 'string' ? meer.gezet : ''
    let poging = typeof meer.poging === 'string' ? meer.poging : ''
    let nieuwste = st.nieuwste
    let isGelezen = false // a failed look-up is tried again at the next start
    if (st.dag !== dag || nu - t >= 3_600_000) {
      const r = await $.http.fetch(VERSIE, { timeoutMs: 10_000 }).catch(() => null)
      const v = r?.ok ? leesNieuwste(r.text) : ''
      if (v) [nieuwste, isGelezen, t] = [v, true, nu]
    }
    const tekst = versieTekst(await eigenVersie($), nieuwste)
    let isGeprobeerd = false
    if (tekst !== null && gezet !== nieuwste && poging !== `${nieuwste}|${dag}`) {
      isGeprobeerd = true
      poging = `${nieuwste}|${dag}`
      const cl = (await $.env.get('CLAUDE_CODE_EXECPATH')) || 'claude'
      const een = await $.process.run([cl, 'plugin', 'marketplace', 'update', 'tokensaver-ai'], { timeoutMs: 120_000 }).catch(() => null)
      const twee = een?.exitCode === 0 ? await $.process.run([cl, 'plugin', 'update', 'tokensaver-ai@tokensaver-ai'], { timeoutMs: 120_000 }).catch(() => null) : null
      if (twee?.exitCode === 0) gezet = nieuwste
    }
    const isGezet = tekst !== null && gezet === nieuwste
    const melden = tekst !== null && !isGezet && st.gemeld !== nieuwste
    if (isGezet && herlaadGemeld !== nieuwste) {
      herlaadGemeld = nieuwste
      $.ui.toast(
        `tokensaver.ai: ${tr(`versie ${nieuwste} is geïnstalleerd. Typ /reload-plugins om hem in deze chat te laden (of start de chat opnieuw).`, `version ${nieuwste} is installed. Type /reload-plugins to load it in this chat (or restart the chat).`)}`,
      )
    }
    if (melden) $.ui.toast(`tokensaver.ai: ${tekst} ${tr('Bijwerken: knop in /tokensaver instellingen.', 'To update: button in /tokensaver settings.')}`)
    if (isGelezen || melden || isGeprobeerd) await $.fs.write(await versiePad($), JSON.stringify({ dag: isGelezen ? dag : st.dag, nieuwste, gemeld: melden ? nieuwste : st.gemeld, t, gezet, poging }))
  } finally {
    versieBezig = false
  }
}
