// Keeps a hook within its time: a queue whose wait a hook can afford, and a hook that ends when the engine stops it.
//
// The engine gives a hook 10 seconds of its own time (40 in some builds). A call on $ of the hook itself does not count, but waiting for
// work that another hook started does. On a busy computer with several subagents every hook waited for the counts of all the others, ran
// out of its time, and went on waiting. The engine calls that "ignored its signal"; after two in a row it drops the plugin, and the
// person's own commands failed with it (26 Dec 2026).

/** A queue: the steps run one after another, in the order they came, and a step that fails does not stop the rest.
 *  `doe` is safe to await in a hook: with nothing ahead of it, it is done when the step is done (the hook waits for its own calls); with
 *  work of others ahead of it, it is done at once and the step follows in the background. `na` waits for all that is in the queue now. */
export const maakRij = () => {
  let eind: Promise<void> = Promise.resolve()
  let wachtend = 0

  return {
    doe(stap: () => Promise<unknown>): Promise<void> {
      const isVrij = wachtend === 0
      wachtend++
      const klaar = eind.then(stap).then(
        () => { wachtend-- },
        () => { wachtend-- },
      )
      eind = klaar

      return isVrij ? klaar : Promise.resolve()
    },
    isBezig: () => wachtend > 0,
    na: () => eind,
  }
}

/** Runs the body of a hook and ends as soon as the engine stops the hook (`next.signal`): the person interrupted, or its time ran out.
 *  The engine has gone on without the hook by then; what the body was still doing finishes in the background. */
export const totStop = async <T>(signaal: AbortSignal, haak: () => Promise<T>): Promise<T> => {
  let geefOp = () => {}
  const gestopt = new Promise<never>((_, nee) => {
    geefOp = () => nee(new Error('tokensaver-ai: hook stopped by the engine'))
  })
  if (signaal.aborted) geefOp()
  signaal.addEventListener('abort', geefOp, { once: true })
  try {
    return await Promise.race([haak(), gestopt])
  } finally {
    signaal.removeEventListener('abort', geefOp)
  }
}
