// The tournament sentence (I099-V07): the short working instruction that came out best in a contest of system-prompt lines.
// Word for word as it was measured, and where: one part at the end of the system prompt, as `--append-system-prompt` puts it,
// and only while the main chat thinks at level max.
// Measured on SWE-bench (50 tasks, Opus 5.5 at max, plugin 0.60.5, December 2026): with the plugin alone $85.22, with the plugin and
// this sentence $37.97; all 50 solved both times. For 3 runs of the first, cut off at 30 minutes, the cost is calculated from their
// chat files. At medium it gave no measurable gain ($8.15 against $8.08, 48 against 47 solved): so max only.
export const TOERNOOIZIN = "Optimize total tokens—both internal thinking and final output—while maintaining high accuracy across all tasks in English or Dutch. Think only as deeply as complexity demands: skip trivial derivations, verify key math or code edge cases once, and stop deliberating when confident.\n\nOutput rules:\n- Closed questions: 1-3 sentences directly answering the prompt.\n- Open tasks: only the steps or arguments necessary for a complete decision.\n- Always omit known context, meta-commentary, and obvious steps.\n- With tools, fetch minimal context and batch calls.\n\nState uncertainty or missing data concisely instead of speculating."

export const ZIN_ID = 'tokensaver-ai:toernooizin'

/** LeanMap/toernooizin: on unless the file holds 0. */
export const zinGekozen = (tekst: string) => tekst.trim() !== '0'

const NIVEAUS = new Set(['low', 'medium', 'high', 'xhigh', 'max'])
export const isNiveau = (x: unknown): x is string => typeof x === 'string' && NIVEAUS.has(x)

/** Where the level came from: this chat's own last request ('stap'), CLAUDE_CODE_EFFORT_LEVEL ('env'), the last chat on this
 * computer ('vorige'), the settings ('settings'); '' when nothing says; 'uit' when the sentence is switched off. */
export type ZinBron = '' | 'stap' | 'env' | 'vorige' | 'settings' | 'uit'
export type Zin = { aan: boolean; denk: string; bron: ZinBron }

/** The level a system prompt is made for, from the first source that names one. A system prompt is made before the first request
 * of its turn, so a chat's own level is known from its second message on; before that, a variable that sets the level for the
 * session decides (also "auto" or "unset": then no level, so no sentence), then the level the last chat on this computer went out
 * with, then the settings. */
export const welkNiveau = async (bronnen: readonly (readonly [ZinBron, () => Promise<unknown>])[]): Promise<{ denk: string; bron: ZinBron }> => {
  for (const [bron, haal] of bronnen) {
    const x = await Promise.resolve()
      .then(haal)
      .catch(() => undefined)
    const v = typeof x === 'string' ? x.trim().toLowerCase() : ''
    if (v) return { denk: v, bron }
  }

  return { denk: '', bron: '' }
}

type Sectie = { id: string; text: string; scope: 'shared' | 'session' }
/** The sections with the sentence as the last one, on the session side of the cache boundary; never twice. */
export const metZin = (secties: readonly Sectie[]): Sectie[] => [...secties.filter(s => s.id !== ZIN_ID), { id: ZIN_ID, text: TOERNOOIZIN, scope: 'session' }]
