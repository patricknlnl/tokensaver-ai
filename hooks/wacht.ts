// A subagent's prompt cache lives five minutes. A subagent that waits for something with a loop in the shell (until grep -q done ...;
// do sleep 10; done) for longer than that writes its whole chat again afterwards: measured at about 208,000 tokens a time, 91 times a week.
// The plugin cannot read a subagent's cache to renew it, so it cuts the wait instead: the loop stops before the five minutes are over
// and says so, the subagent runs it again, and that request of its own renews the cache at the read price.
// Only a command that does nothing but wait and look: stopping it halfway loses nothing.

import { waarde } from './tabel'

/** Seconds a wait may last: the cache counts from the start of the request before it, so well under 300. */
export const WACHT_SEC = waarde<number>('WACHT_SEC')
const KIJKEN = new Set(['sleep', 'grep', 'test', '[', '[[', 'cat', 'tail', 'head', 'echo', 'ls', 'date', 'true', 'false', 'done', 'fi', 'wc', 'break', ':'])
const VOORAF = /^(?:timeout\s+\d+[smh]?|bash\s+-c|sh\s+-c|until|while|if|elif|!)\s+/
/** True for a command that only waits and looks: a sleep in it, and every part of it a sleep, a test or a read of a file. */
export const isWachten = (opdracht: string) => {
  if (!/\bsleep\s+\d/.test(opdracht) || /\$\(|`|<</.test(opdracht)) return false
  const kaal = opdracht.replace(/\d?&?>\s*\/dev\/null|2>&1/g, ' ')
  if (/[<>]/.test(kaal)) return false
  const delen = kaal
    .replace(/['"]/g, ' ')
    .split(/;|&&|\|\||\||\n|\bdo\b|\bthen\b|\belse\b|[(){}]/)
    .map(x => x.trim())
    .filter(Boolean)

  return delen.every(d => {
    let x = d
    while (VOORAF.test(x)) x = x.replace(VOORAF, '').trim()

    return x === '' || KIJKEN.has(x.split(/\s+/)[0] as string)
  })
}
export const WACHT_NOOT = `[tokensaver.ai: still waiting after ${WACHT_SEC} s. The wait was cut so your prompt cache stays valid - run the same command again to keep waiting.]`
/** The same command, stopped after WACHT_SEC seconds with a note; any other way it ends, it ends as it would have. */
export const inStukken = (opdracht: string) =>
  `timeout ${waarde<number>('WACHT_SEC')} bash -c '${opdracht.replace(/'/g, `'\\''`)}' || { r=$?; if [ $r -eq 124 ]; then echo "${WACHT_NOOT}"; else exit $r; fi; }`
