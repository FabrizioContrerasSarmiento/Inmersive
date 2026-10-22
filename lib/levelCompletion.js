import { levels } from "../data/levels.js";

export const REQUIRED_LEVEL_IDS = Object.freeze(levels.map((level) => level.id));

export function completionSummary(completedLevels) {
  const completed = new Set(completedLevels);
  return {
    recoveredCount: REQUIRED_LEVEL_IDS.filter((id) => completed.has(id)).length,
    allLevelsCompleted: REQUIRED_LEVEL_IDS.every((id) => completed.has(id)),
  };
}
