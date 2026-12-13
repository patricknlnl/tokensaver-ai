// The words of /tokensaver, in English and in Dutch. The command itself works on the Dutch words, so the English ones are turned
// into those first. Both work whatever language the plugin speaks: someone who reads an old Dutch tip or the other language's
// website still gets what they typed.
const EERSTE: [RegExp, string][] = [
  [/^on$/, 'aan'],
  [/^off$/, 'uit'],
  [/^settings$/, 'instellingen'],
  [/^subagent[- ]?model\b/, 'hulpmodel'],
  [/^subagent[- ]?thinking\b/, 'hulpdenken'],
  [/^subscription\b/, 'abonnement'],
  [/^credit\b/, 'tegoed'],
  [/^keep[- ]?working\b/, 'doorwerken'],
  [/^window\b/, 'venster'],
  [/^reports\b/, 'meld'],
]
const TWEEDE: Record<string, string> = { off: 'uit', low: 'laag', medium: 'middel' }

/** What the person asked for, in the command's Dutch words: lower case, single spaces. */
export const wensVan = (args: string) => {
  let w = args.trim().toLowerCase().replace(/\s+/g, ' ')
  for (const [re, nl] of EERSTE)
    if (re.test(w)) {
      w = w.replace(re, nl)
      break
    }
  const m = /^(hulpmodel|hulpdenken|doorwerken|venster) (off|low|medium)$/.exec(w)
  if (m) w = `${m[1]} ${TWEEDE[m[2] as string]}`
  const r = /^meld (off|on)$/.exec(w)
  if (r) w = `meld ${r[1] === 'off' ? 'uit' : 'aan'}`

  return w.replace(/^doorwerken (\d{1,2}) ?(?:h|hrs?|hours?)$/, 'doorwerken $1')
}

/** The code behind /tokensaver credit or /tokensaver tegoed, as typed: codes are case-sensitive. */
export const codeVan = (args: string) => args.trim().replace(/^(?:tegoed|credit)\b\s*/i, '')

/** The compaction window of /tokensaver venster (window): what goes in LeanMap/compactvenster. '' for automatic (no file: the plugin's
 * own choice), '0' to leave it to Claude Code, or a number of tokens from 100,000 to 1,000,000 (300000, 300.000, 300,000 or 300k).
 * null for anything else. */
export const vensterVan = (w: string): string | null => {
  const x = w.trim().toLowerCase()
  if (/^(auto|automatisch|automatic)$/.test(x)) return ''
  if (/^(uit|off|0)$/.test(x)) return '0'
  const m = /^(\d+)\s*(k)?$/.exec(/^\d{1,3}(?:[.,]\d{3})+$/.test(x) ? x.replace(/[.,]/g, '') : x)
  if (!m) return null
  const n = Number(m[1]) * (m[2] ? 1000 : 1)

  return n >= 100_000 && n <= 1_000_000 ? String(n) : null
}
