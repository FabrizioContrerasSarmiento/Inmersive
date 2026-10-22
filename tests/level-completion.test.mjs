import test from "node:test";
import assert from "node:assert/strict";
import { levels } from "../data/levels.js";
import { emptyProgress, completeProgress } from "../lib/progressModel.js";
import { emptyDebugProgress, completeDebugProgress, normalizeDebugProgress } from "../lib/debugProgress.js";
import { REQUIRED_LEVEL_IDS, completionSummary } from "../lib/levelCompletion.js";

test("the required pages use all seven real level IDs", () => {
  assert.deepEqual(REQUIRED_LEVEL_IDS, levels.map((level) => level.id));
  assert.equal(REQUIRED_LEVEL_IDS.length, 7);
  assert.deepEqual(completionSummary([]), { recoveredCount: 0, allLevelsCompleted: false });
});

test("completing only level seven keeps the ending sealed and survives session reload", () => {
  const normal = emptyProgress();
  const debug = completeDebugProgress(emptyDebugProgress(), "castillo");
  assert.deepEqual(completionSummary(debug.completedLevels), { recoveredCount: 1, allLevelsCompleted: false });
  assert.deepEqual(completionSummary(normal.completedLevels), { recoveredCount: 0, allLevelsCompleted: false });
  const reloaded = normalizeDebugProgress(JSON.parse(JSON.stringify(debug)));
  assert.deepEqual(completionSummary(reloaded.completedLevels), { recoveredCount: 1, allLevelsCompleted: false });
});

test("out-of-order completions stay sealed at six and open after the last missing page", () => {
  let debug = emptyDebugProgress();
  for (const id of ["castillo", "bosque", "pantano", "torre", "luciernagas", "duloc"]) {
    debug = completeDebugProgress(debug, id);
  }
  assert.deepEqual(completionSummary(debug.completedLevels), { recoveredCount: 6, allLevelsCompleted: false });
  debug = completeDebugProgress(debug, "guardias");
  assert.deepEqual(completionSummary(debug.completedLevels), { recoveredCount: 7, allLevelsCompleted: true });
  assert.deepEqual(completionSummary(normalizeDebugProgress(debug).completedLevels), { recoveredCount: 7, allLevelsCompleted: true });
});

test("normal completion remains linear and the final level is counted immediately", () => {
  let normal = emptyProgress();
  for (const id of REQUIRED_LEVEL_IDS.slice(0, -1)) normal = completeProgress(normal, id);
  assert.deepEqual(completionSummary(normal.completedLevels), { recoveredCount: 6, allLevelsCompleted: false });
  const next = completeProgress(normal, REQUIRED_LEVEL_IDS.at(-1));
  assert.deepEqual(completionSummary(next.completedLevels), { recoveredCount: 7, allLevelsCompleted: true });
  assert.deepEqual(completionSummary(normal.completedLevels), { recoveredCount: 6, allLevelsCompleted: false });
  assert.deepEqual(completionSummary([...next.completedLevels, "unknown", "unknown"]), { recoveredCount: 7, allLevelsCompleted: true });
});
