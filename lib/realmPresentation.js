// Presentation only: the level session remains the authority for every puzzle.
const marks = { luciernagas: [5, 5, 5], pantano: [1, 3, 4], guardias: [1, 1, 1], duloc: [4, 4, 1], torre: [1, 2, 3], castillo: [4, 4, 4] };
export const realmFor = (id) => ["luciernagas", "pantano", "bosque"].includes(id) ? "pantano" : ["duloc", "guardias"].includes(id) ? "duloc" : "castillo";

export function realmPresentation(id, state = {}) {
  if (!Number.isInteger(state.stage)) return { progress: 0, ...state };
  const targets = marks[id] || [1, 1, 1];
  const completed = targets.slice(0, state.stage).reduce((sum, count) => sum + count, 0);
  const partial = state.stageTarget ? (state.stage + Math.min(1, state.marks / state.stageTarget)) / 3 : (completed + Math.min(state.marks, targets[state.stage])) / targets.reduce((a, b) => a + b, 0);
  const progress = state.status === "complete" ? 1 : Math.min(.99, partial);
  return {
    ...state, trial: true, progress, solved: state.status === "complete", layerCount: progress * 8,
    symbolCount: Math.floor(progress * 3), angle: state.angle ?? progress * 2,
    feedback: ["wrong", "retry", "runeRetry", "runeTimeout"].includes(state.feedback) ? "error" : state.feedback,
  };
}
