// Updating by itself: Claude Code updates a marketplace and its plugins at startup when the person's settings say autoUpdate for it.
// For a marketplace that is not Anthropic's that is off unless the person turns it on; the panel offers one button for it.
// Only the person's press writes it, into their own user settings (~/.claude/settings.json), and nothing else in that file changes.

export const MARKT = 'tokensaver-ai'
type Obj = Record<string, unknown>
const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null && !Array.isArray(x)

/** True when the user settings already turn it on. */
export const staatAan = (instellingen: string) => {
  try {
    const s = JSON.parse(instellingen) as unknown
    const m = isObj(s) && isObj(s.extraKnownMarketplaces) ? s.extraKnownMarketplaces[MARKT] : null

    return isObj(m) && m.autoUpdate === true
  } catch {
    return false
  }
}
/**
 * The settings file with autoUpdate on for this marketplace, or null when it cannot be done safely: a settings file that is not
 * plain JSON is left alone, and without a known source (from the settings or from known_marketplaces.json) nothing is written.
 */
export const zetAan = (instellingen: string, bekend: string): string | null => {
  let s: unknown
  try {
    s = instellingen.trim() === '' ? {} : JSON.parse(instellingen)
  } catch {
    return null
  }
  if (!isObj(s)) return null
  const lijst = isObj(s.extraKnownMarketplaces) ? s.extraKnownMarketplaces : {}
  const nu = isObj(lijst[MARKT]) ? lijst[MARKT] : {}
  let bron = nu.source
  if (!isObj(bron))
    try {
      const k = JSON.parse(bekend) as unknown
      bron = isObj(k) && isObj(k[MARKT]) ? k[MARKT].source : undefined
    } catch {
      bron = undefined
    }
  if (!isObj(bron)) return null

  return `${JSON.stringify({ ...s, extraKnownMarketplaces: { ...lijst, [MARKT]: { ...nu, source: bron, autoUpdate: true } } }, null, 2)}\n`
}
