// Pure transitions shared by the trials. A mistake resets only the active
// stage after its last candle; completed checkpoints are never rolled back.
export const initialSession = (checkpoint = 0, seed = 1) => ({ stage: checkpoint, seed, marks: 0, mistakes: 0, failures: 0, status: "waiting", feedback: "", revision: 0 });
export function advanceSession(state, event, rules) {
  if (event.type === "start" && state.status === "waiting") return { ...state, status: "playing", seed: event.seed, revision: state.revision + 1 };
  if (event.type === "continue" && state.status === "checkpoint") return { ...state, status: "playing", revision: state.revision + 1 };
  if (state.status !== "playing") return state;
  if (event.type === "correct") {
    const marks = state.marks + 1;
    if (marks < (rules.marksByStage?.[state.stage] ?? rules.marks)) return { ...state, marks, feedback: "correct" };
    if (state.stage + 1 === rules.phases) return { ...state, marks, status: "complete", feedback: "complete" };
    return { ...state, stage: state.stage + 1, seed: state.seed + 7919, marks: 0, mistakes: 0, failures: 0, status: "checkpoint", feedback: "checkpoint", revision: state.revision + 1 };
  }
  if (event.type === "wrong") {
    if (rules.resetOnWrong) return { ...state, marks: 0, mistakes: (state.mistakes + 1) % rules.attempts, failures: state.failures + 1, feedback: "retry", revision: state.revision + 1 };
    if (rules.runeFinal && state.stage === rules.phases - 1) return { ...state, marks: 0, mistakes: 0, failures: state.failures + 1, feedback: "runeRetry", revision: state.revision + 1 };
    const mistakes = state.mistakes + 1;
    if (mistakes < rules.attempts) return { ...state, mistakes, failures: state.failures + 1, feedback: "wrong" };
    return { ...state, mistakes: 0, failures: state.failures + 1, marks: 0, seed: state.seed + 3571, feedback: "retry", revision: state.revision + 1 };
  }
  if (event.type === "timeout" && rules.runeFinal && state.stage === rules.phases - 1) return { ...state, marks: 0, mistakes: 0, failures: state.failures + 1, feedback: "runeTimeout", revision: state.revision + 1 };
  return state;
}
