// The steps of the turn.complete hook, run one after the other. `stand` says which step ran last and when the
// sequence began, so a failure report can name the slow step.
export const stand = { stap: '', begin: 0 }

// Runs the steps in order. Stops before a step when the signal has aborted (the engine gave up on the hook), and
// returns false then. A step that rejects does not stop the rest: `fout` hears which one and why. Returns true when all steps ran.
export const loopStappen = async (
  stappen: Array<[string, () => Promise<unknown>]>,
  signal: { aborted: boolean } | undefined,
  nu: () => number,
  fout: (naam: string, x: unknown) => void = () => undefined,
): Promise<boolean> => {
  stand.begin = nu()
  for (const [naam, stap] of stappen) {
    if (signal?.aborted) return false
    stand.stap = naam
    try {
      await stap()
    } catch (x) {
      // one failing step does not stand in the way of the others
      fout(naam, x)
    }
  }
  return true
}
