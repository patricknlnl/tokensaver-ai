// Doorwerken: a session the person set with /tokensaver doorwerken (keep-working in English) keeps going on its own. Two parts:
// a call that only reads is let through where the engine would ask, and a chat that falls silent gets a nudge to go on.

/** Tools that only read. */
const LEES = new Set(['Read', 'Glob', 'Grep', 'mcp__tokensaver-ai__beeld'])
/** Commands that only read or show, never write; the first word of each part of a shell line. */
const OPDRACHT = new Set([
  'ls', 'dir', 'cat', 'head', 'tail', 'wc', 'grep', 'rg', 'echo', 'printf', 'pwd', 'sort', 'uniq', 'cut', 'file', 'stat', 'du', 'df',
  'nvidia-smi', 'tasklist', 'ps', 'date', 'whoami', 'which', 'type', 'basename', 'dirname', 'realpath', 'tr', 'nproc', 'free', 'uptime', 'true',
  'get-childitem', 'gci', 'get-content', 'gc', 'select-string', 'get-process', 'test-path', 'measure-object', 'select-object', 'get-date',
  'get-item', 'format-table', 'format-list', 'sort-object', 'where-object', 'out-string', 'resolve-path', 'get-location', 'write-output',
])
const GIT = new Set(['status', 'log', 'diff', 'show', 'rev-parse', 'ls-files', 'blame', 'describe'])

/** One part of a shell line, without pipes or separators: does it only read? */
const deelLeest = (deel: string) => {
  const w = deel.trim().split(/\s+/).filter((x) => x !== '')
  if (w.length === 0) return true
  // a leading cd only moves the shell
  const [eerste = '', tweede = ''] = w
  const naam = eerste.toLowerCase().replace(/\.exe$/, '')
  if (naam === 'cd') return true
  if (naam === 'git') return GIT.has(w.slice(1).find((x) => !x.startsWith('-')) ?? '') && !w.includes('--output')
  if (naam === 'sed') return tweede === '-n' && !w.some((x) => /^-[a-z]*i/.test(x) && x !== '-n')
  if (naam === 'find') return !w.some((x) => /^-(exec|execdir|delete|ok|fprint|fls)/.test(x))
  if (naam === 'sort') return !w.some((x) => x === '-o' || x.startsWith('--output'))

  return OPDRACHT.has(naam)
}

/** A shell line that only reads: no redirection into a file, no command inside a command, each part read-only. */
export const leestAlleen = (regel: string) => {
  if (regel.length > 2000 || /[`]|\$\(|<\(|>\(|>(?!&|\s*\/dev\/null|\s*nul\b|\s*\$null)/i.test(regel)) return false

  return regel.split(/\|\||&&|[|;\n]/).every(deelLeest)
}

/** Does this call do no harm: a reading tool, or a shell line that only reads. */
export const onschuldig = (tool: string, input: unknown) => {
  if (LEES.has(tool)) return true
  if (tool !== 'Bash' && tool !== 'PowerShell') return false
  const c = (input as { command?: unknown } | null)?.command

  return typeof c === 'string' && leestAlleen(c)
}

/** How long a session keeps going: '12' or '12 uur' gives hours (1 to 48), '' gives 12, 'uit' gives 0; null when not understood. */
export const leesUren = (s: string) => {
  const t = s.trim()
  if (t === '') return 12
  if (t === 'uit' || t === 'off') return 0
  const m = /^(\d{1,2})(?:\s*(?:u|uur))?$/.exec(t)
  const n = m ? Number(m[1]) : NaN

  return n >= 1 && n <= 48 ? n : null
}

/** Wait this long after a turn before the nudge: a background job that ends wakes the chat sooner by itself. */
export const PAUZE = 10 * 60_000
/** The nudge itself. */
export const DUW =
  'tokensaver.ai, doorwerken staat aan: de gebruiker is er niet en wil dat je doorgaat. Ga verder met de taak waar je mee bezig was, zonder te vragen of je verder mag. ' +
  'Wacht je op een taak op de achtergrond, kijk dan kort hoe die ervoor staat en ga daarmee verder. Stop alleen voor iets dat schade kan doen of niet terug te draaien is; zeg dan wat je nodig hebt en wacht. Is de taak af, zeg dat in één zin.'
/** The nudge for someone who has the plugin in English. */
export const DUW_EN =
  'tokensaver.ai, keep working is on: the user is away and wants you to go on. Carry on with the task you were doing, without asking whether you may go on. ' +
  'If you are waiting for a background task, check briefly how it stands and go on from there. Stop only for something that can do harm or cannot be undone; then say what you need and wait. If the task is done, say so in one sentence.'
