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
  const m = /^(hulpmodel|hulpdenken|doorwerken) (off|low|medium)$/.exec(w)
  if (m) w = `${m[1]} ${TWEEDE[m[2] as string]}`

  return w.replace(/^doorwerken (\d{1,2}) ?(?:h|hrs?|hours?)$/, 'doorwerken $1')
}

/** The code behind /tokensaver credit or /tokensaver tegoed, as typed: codes are case-sensitive. */
export const codeVan = (args: string) => args.trim().replace(/^(?:tegoed|credit)\b\s*/i, '')
