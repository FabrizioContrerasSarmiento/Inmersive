import test from "node:test";
import assert from "node:assert/strict";
import { levels } from "../data/levels.js";
import { filmContinuationDestination, filmFragmentFor, filmFragments } from "../data/filmFragments.js";
import { completeDebugProgress, emptyDebugProgress } from "../lib/debugProgress.js";
import { completionSummary } from "../lib/levelCompletion.js";

test("the seven real level IDs map once to ordered, non-overlapping film fragments", () => {
  assert.deepEqual(Object.keys(filmFragments), levels.map((level) => level.id));
  assert.equal(new Set(Object.values(filmFragments).map((fragment) => fragment.src)).size, 7);
  assert.deepEqual(Object.values(filmFragments).map(({ start, end, duration }) => ({ start, end, duration })), [
    { start: "00:00:00", end: "00:11:51", duration: 711 },
    { start: "00:11:51", end: "00:23:43", duration: 712 },
    { start: "00:23:43", end: "00:35:34", duration: 711 },
    { start: "00:35:34", end: "00:47:26", duration: 712 },
    { start: "00:47:26", end: "00:59:17", duration: 711 },
    { start: "00:59:17", end: "01:11:09", duration: 712 },
    { start: "01:11:09", end: "01:23:00", duration: 711 },
  ]);
  for (const level of levels) {
    const fragment = filmFragmentFor(level.id);
    assert.equal(fragment.levelId, level.id);
    assert.match(fragment.src, /^\/video\/fragments\/shrek-nivel-\d{2}\.mp4$/);
    assert.match(fragment.subtitles, /^\/video\/fragments\/shrek-nivel-\d{2}\.es\.vtt$/);
  }
  assert.equal(filmFragmentFor("inventado"), null);
});

test("film navigation uses the saved completion summary and never unlocks the ending by itself", () => {
  let progress = completeDebugProgress(emptyDebugProgress(), "castillo");
  assert.equal(filmContinuationDestination(completionSummary(progress.completedLevels).allLevelsCompleted), "/mapa");
  for (const level of levels.filter((item) => item.id !== "castillo")) {
    progress = completeDebugProgress(progress, level.id);
  }
  assert.equal(filmContinuationDestination(completionSummary(progress.completedLevels).allLevelsCompleted), "/final");
});
