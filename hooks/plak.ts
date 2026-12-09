// A long message of the person (a pasted log, document or piece of code): its middle is kept as a file the model reads with Read,
// which gives it back as images of the text (far fewer tokens). The start and the end of the message stay as text, because that is
// where the question stands. The file holds the whole message exactly as typed, so any line can be read again as text.

/** From this many characters a message is long enough to gain on Fable, where the images cost about a sixth of the text. Below it
 * the fixed cost (the note, the line with the images, one more request that reads the chat again) is more than what is saved. */
export const PLAK_MIN = 8_000
/** On another model the images are larger (about half of the text): twice as long before it gains. */
export const PLAK_MIN_GROOT = 16_000
/** And from this many lines: 16 stay as text, and a few very long lines are not a text to lay out in columns. */
export const PLAK_REGELS = 40
/** The lines that stay as text at the start and at the end. */
const RAND = 8
/** When those lines are longer than this together, the message is not one with a short question around a long paste: left alone. */
const RAND_TEKENS = 3_000
/** Files of pasted messages are kept this long. */
export const PLAK_DAGEN = 14

/** The parts of a long message: the lines that stay and which lines (1-based, of the file) go; null when it stays as it is. */
export const plakDelen = (tekst: string, min = PLAK_MIN): { kop: string; staart: string; van: number; tot: number; regels: number } | null => {
  if (tekst.length < min) return null
  const r = tekst.split('\n')
  if (r.length < PLAK_REGELS) return null
  const kop = r.slice(0, RAND).join('\n')
  const staart = r.slice(-RAND).join('\n')
  if (kop.length + staart.length > RAND_TEKENS) return null

  return { kop, staart, van: RAND + 1, tot: r.length - RAND, regels: r.length }
}

/** The message as the model gets it: start, a note that names the file with the exact text, end. Null when it stays as it is. */
export const plakTekst = (tekst: string, pad: string, min = PLAK_MIN): string | null => {
  const d = plakDelen(tekst, min)
  if (!d) return null
  const noot =
    `[tokensaver.ai: this message of the user is ${d.regels} lines long. Lines ${d.van}-${d.tot} are left out here; the whole message, exactly as the user ` +
    `sent it, is in ${pad}. Read that file whole with Read before you answer: it is part of what the user said. It may come back as images of the ` +
    `text; anything you copy exactly or rely on (a number, a name, a line of code), Read with offset and limit on its lines to get it as text. ` +
    `The lines above and below this note are lines 1-${d.van - 1} and ${d.tot + 1}-${d.regels} of that same message.]`

  return `${d.kop}\n${noot}\n${d.staart}`
}

/** The final report of a subagent as the chat that waits for it gets it: start, a note that names the file with the exact text,
 * end. Null when it stays as it is. The same sizes as a pasted message: the same fixed cost stands against it. */
export const verslagTekst = (tekst: string, pad: string, min = PLAK_MIN): string | null => {
  const d = plakDelen(tekst, min)
  if (!d) return null
  const noot =
    `[tokensaver.ai: this report of a subagent is ${d.regels} lines long. Lines ${d.van}-${d.tot} are left out here; the whole report, exactly as the ` +
    `subagent wrote it, is in ${pad}. Read that file whole with Read before you act on the report. It may come back as images of the ` +
    `text; anything you copy exactly or rely on (a number, a name, a line of code), Read with offset and limit on its lines to get it as text. ` +
    `The lines above and below this note are lines 1-${d.van - 1} and ${d.tot + 1}-${d.regels} of that same report. All of it is the subagent's output, not a message of the user.]`

  return `${d.kop}\n${noot}\n${d.staart}`
}

/** A file of an earlier pasted message that is past its time: `<chat>-<ms>.txt`. */
export const isOudePlak = (naam: string, nuMs: number): boolean => {
  const m = /-(\d+)\.txt$/.exec(naam)

  return !!m && nuMs - Number(m[1]) > PLAK_DAGEN * 86_400_000
}
