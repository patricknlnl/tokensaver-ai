// Writes a shared file safely: in one step, or only on the version it was read at.
import type { EngineInterface } from 'claude-code'

/** What a path's name stands at, for a versioned write: 0 when it is not there, null when that cannot be said now. */
export function versieVan($: EngineInterface, pad: string) {
  return $.fs.stat(pad).then(
    s => s.version ?? null,
    no => (/ENOENT$/.test(String((no as Error)?.message ?? '')) ? 0 : null),
  )
}
// A counter file is read, added to and written back. Between the read and the write another chat (or the one-time merge of the old
// terminal counters) may have written it: a plain write then wipes what that one added. So the version is asked before the read and the
// write lands only on that version. False: it did not land, and the caller keeps its booking for the next write. When the version
// cannot be said (null), the write is a plain one, as it always was.
export async function schrijfAls($: EngineInterface, pad: string, versie: number | null, tekst: string) {
  if (versie === null) {
    await $.fs.write(pad, tekst)

    return true
  }
  const w = (await $.fs.write(pad, tekst, { ifVersion: versie })) as { isSet?: boolean } | undefined

  return w?.isSet !== false
}
/** Writes a small file (the credit, the lessons) in one step (a new file moved over it); where that cannot be done, as a plain write as before. */
export async function schrijfHeel($: EngineInterface, pad: string, tekst: string) {
  const tmp = `${pad}.${(await $.clock.now()).toString(36)}${Math.random().toString(36).slice(2, 8)}.tmp`
  try {
    await $.fs.write(tmp, tekst)
    await $.fs.rename(tmp, pad)
    return
  } catch {
    await $.fs.remove(tmp).catch(() => undefined)
  }
  await $.fs.write(pad, tekst)
}
