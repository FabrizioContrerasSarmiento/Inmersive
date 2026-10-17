import { levels } from "../data/levels.js";
import { hasMirrorRelics } from "./progressModel.js";

export const DEBUG_PROGRESS_KEY = "shrek-debug-progress-v1";

export const emptyDebugProgress = () => ({ completedLevels: [], checkpoints: {}, startAtCover: false });

export function normalizeDebugProgress(value) {
  if (!value || typeof value !== "object") return emptyDebugProgress();
  const saved = new Set(Array.isArray(value.completedLevels) ? value.completedLevels : []);
  const completedLevels = levels.filter((level) => saved.has(level.id)).map((level) => level.id);
  const checkpoints = Object.fromEntries(levels.flatMap((level) => {
    const stage = value.checkpoints?.[level.id];
    return Number.isInteger(stage) && stage > 0 && stage < level.phases ? [[level.id, stage]] : [];
  }));
  return { completedLevels, checkpoints, startAtCover: value.startAtCover === true };
}

export function completeDebugProgress(progress, id, earnedLevels = []) {
  // Debug opens routes, but it never fabricates the objects required by the seal.
  if (id === "castillo" && !hasMirrorRelics([...earnedLevels, ...progress.completedLevels])) return progress;
  if (!levels.some((level) => level.id === id)) return progress;
  const completed = new Set([...progress.completedLevels, id]);
  const checkpoints = { ...progress.checkpoints };
  delete checkpoints[id];
  return { ...progress, completedLevels: levels.filter((level) => completed.has(level.id)).map((level) => level.id), checkpoints, startAtCover: false };
}

export function checkpointDebugProgress(progress, id, stage) {
  const level = levels.find((item) => item.id === id);
  const previous = progress.checkpoints[id] || 0;
  if (!level || stage !== previous + 1 || stage >= level.phases) return progress;
  return { ...progress, checkpoints: { ...progress.checkpoints, [id]: stage } };
}
