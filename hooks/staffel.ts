// Tegoed (credit) is bought in advance: the more bought at once, the more credit on top. No imports, so the seller's script
// (verkoop/maak-code.mjs, plain Node) reads the same table as the plugin.

/** [from this many dollars paid, extra credit on top as a share]. Kept in order; the last row that fits wins. */
export const STAFFEL: readonly (readonly [number, number])[] = [
  [0, 0],
  [50, 0.1],
  [200, 0.2],
  [1000, 0.3],
  [5000, 0.4],
]
export const bonus = (betaald: number) => (Number.isFinite(betaald) && betaald > 0 ? STAFFEL.filter(([vanaf]) => betaald >= vanaf).at(-1)?.[1] ?? 0 : 0)
/** The staffel in one line, for the settings page and the order page: 'vanaf $50 +10%, vanaf $200 +20%, ...'. */
export const staffelTekst = () =>
  STAFFEL.filter(([, b]) => b > 0)
    .map(([vanaf, b]) => `vanaf $${vanaf} +${Math.round(b * 100)}%`)
    .join(', ')
/** The credit a payment buys, in dollars, rounded to whole cents. */
export const tegoedVoor = (betaald: number) => (Number.isFinite(betaald) && betaald > 0 ? Math.round(betaald * (1 + bonus(betaald)) * 100) / 100 : 0)
