import { levels } from "../data/levels.js";
import { normalizedCheckpoint } from "./progressModel.js";

export const DEBUG_PROGRESS_KEY = "shrek-debug-progress-v1";

export const emptyDebugProgress = () => ({ completedLevels: [], checkpoints: {}, startAtCover: false, initialFilmSeen: false });

export function normalizeDebugProgress(value) {
  if (!value || typeof value !== "object") return emptyDebugProgress();
  const saved = new Set(Array.isArray(value.completedLevels) ? value.completedLevels : []);
  const completedLevels = levels.filter((level) => saved.has(level.id)).map((level) => level.id);
  const checkpoints = Object.fromEntries(levels.flatMap((level) => {
    const stage = normalizedCheckpoint(level, value.checkpoints?.[level.id]);
    return stage ? [[level.id, stage]] : [];
  }));
  return {
    completedLevels,
    checkpoints,
    startAtCover: value.startAtCover === true,
    initialFilmSeen: value.initialFilmSeen === true || completedLevels.length > 0,
  };
}

export function completeDebugProgress(progress, id) {
  if (!levels.some((level) => level.id === id)) return progress;
  const completed = new Set([...progress.completedLevels, id]);
  const checkpoints = { ...progress.checkpoints };
  delete checkpoints[id];
  return { ...progress, completedLevels: levels.filter((level) => completed.has(level.id)).map((level) => level.id), checkpoints, startAtCover: false, initialFilmSeen: true };
}

export function checkpointDebugProgress(progress, id, stage) {
  const level = levels.find((item) => item.id === id);
  const previous = progress.checkpoints[id] || 0;
  if (!level || stage !== previous + 1 || stage >= level.phases) return progress;
  return { ...progress, checkpoints: { ...progress.checkpoints, [id]: stage } };
}
