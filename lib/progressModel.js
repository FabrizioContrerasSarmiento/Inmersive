import { levels } from "../data/levels.js";

export const STORAGE_KEY = "signal-88-progress";
export const emptyProgress = (resetAt = 0, startAtCover = false) => ({ schemaVersion: 2, completedLevels: [], checkpoints: {}, resetAt, startAtCover });

export function normalizeProgress(value) {
  const result = emptyProgress();
  if (!value || typeof value !== "object") return result;
  if (value.schemaVersion !== 2) {
    // A legacy object certifies its preceding journey. Preserve earned objects
    // without treating a later, isolated clue as completion of earlier chapters.
    const clues = new Set(Array.isArray(value) ? value : Array.isArray(value.clues) ? value.clues : []);
    for (const level of levels.filter((item) => item.clueId)) {
      if (!clues.has(level.clueId)) break;
      result.completedLevels = levels.slice(0, level.number).map((item) => item.id);
    }
    return result;
  }
  const saved = new Set(Array.isArray(value.completedLevels) ? value.completedLevels : []);
  for (const level of levels) {
    if (!saved.has(level.id)) break;
    result.completedLevels.push(level.id);
  }
  result.resetAt = Number.isSafeInteger(value.resetAt) && value.resetAt >= 0 ? value.resetAt : 0;
  result.startAtCover = value.startAtCover === true;
  const active = levels[result.completedLevels.length];
  const checkpoint = active && value.checkpoints?.[active.id];
  if (Number.isInteger(checkpoint) && checkpoint > 0 && checkpoint < active.phases) result.checkpoints[active.id] = checkpoint;
  return result;
}

export function mergeProgress(local, remote) {
  const a = normalizeProgress(local), b = normalizeProgress(remote);
  // A reset is a new story: a late read from the previous story cannot restore it.
  if (a.resetAt !== b.resetAt) return a.resetAt > b.resetAt ? a : b;
  const next = normalizeProgress({ ...a, completedLevels: [...a.completedLevels, ...b.completedLevels] });
  const active = levels[next.completedLevels.length];
  if (active) {
    const checkpoint = Math.max(a.checkpoints[active.id] || 0, b.checkpoints[active.id] || 0);
    if (checkpoint) next.checkpoints[active.id] = checkpoint;
  }
  return next;
}

export const collectedClues = (progress) => levels.filter((level) => level.clueId && progress.completedLevels.includes(level.id)).map((level) => level.clueId);
export const hasMirrorRelics = (completedLevels) => {
  const clues = collectedClues({ completedLevels });
  return ["cebolla-encantada", "pergamino-real"].every((id) => clues.includes(id));
};

export function completeProgress(progress, id) {
  if (id === "castillo" && !hasMirrorRelics(progress.completedLevels)) return progress;
  if (progress.completedLevels.includes(id)) return progress; // idempotent
  const level = levels[progress.completedLevels.length];
  if (!level?.ready || level.id !== id) return progress;
  return { ...progress, completedLevels: [...progress.completedLevels, id], checkpoints: {}, startAtCover: false };
}

export function checkpointProgress(progress, id, stage) {
  const level = levels[progress.completedLevels.length];
  const previous = progress.checkpoints[id] || 0;
  if (!level?.ready || level.id !== id || stage !== previous + 1 || stage >= level.phases) return progress;
  return { ...progress, checkpoints: { [id]: stage } };
}
