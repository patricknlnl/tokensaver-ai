// The plugin's own licence rules, without imports: the sales server's beheer.mjs reads them under plain Node.

/**
 * `betaald`: features that need a licence (none: all free). `plannen`: beginnings of the plan names that have to pay, such as
 * "Max" (none: every plan). `open`: the features this person's licence unlocks, until and including `tot` (YYYY-MM-DD, '' = no end).
 */
export type Licentie = { v: 1; betaald: string[]; plannen: string[]; open: string[]; tot: string }
/**
 * The owner's rules (6 Dec 2026, turned round the same day): tokensaver's own technique needs credit, on every plan (`plannen` empty
 * = every plan, also one not known); the settings anyone could make themselves (hulpmodel, hulpdenken), the panel and the counters
 * stay free. Every new computer gets a welcome credit once (verkoop/server, /welkom), so the technique can be tried first.
 * What is taken off the credit is in tegoed.ts (afschrijving): 5% of what the technique provably saved, never of the settings.
 */
export const BELEID: Licentie = { v: 1, betaald: ['kaart', 'kort', 'begin', 'browser', 'beeld', 'warmhouden', 'uitbesteden', 'eencontrole', 'toernooi'], plannen: [], open: [], tot: '' }
