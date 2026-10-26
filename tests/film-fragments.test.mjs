import { spawnSync } from "node:child_process";
import test from "node:test";
import assert from "node:assert/strict";
import { levels } from "../data/levels.js";
import { filmContinuationDestination, filmFragmentFor, filmFragments, filmMediaUrl } from "../data/filmFragments.js";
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
    assert.ok(fragment.src.endsWith(`/shrek-nivel-${String(level.number).padStart(2, "0")}.mp4`));
    assert.equal(fragment.subtitles, undefined);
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


test("remote video base retains /fragments, normalizes slashes and encodes filenames", () => {
 assert.equal(filmMediaUrl("shrek-nivel-01.mp4", " https://pub-example.r2.dev/fragments/// "), "https://pub-example.r2.dev/fragments/shrek-nivel-01.mp4");
 assert.equal(filmMediaUrl("una película.mp4", ""), "/video/fragments/una%20pel%C3%ADcula.mp4");
});


test("the production variable actually selects remote URLs for all seven levels", () => {
 const result = spawnSync(process.execPath, ["--input-type=module", "-e", "import {filmFragments} from './data/filmFragments.js';console.log(JSON.stringify(Object.values(filmFragments).map(f=>f.src)))"], { env: { ...process.env, NEXT_PUBLIC_FILM_BASE_URL: "https://pub-example.r2.dev/fragments" }, encoding: "utf8" });
 assert.equal(result.status, 0, result.stderr);
 const urls = JSON.parse(result.stdout.trim()); assert.equal(urls.length, 7);
 urls.forEach((url, i) => assert.equal(url, `https://pub-example.r2.dev/fragments/shrek-nivel-${String(i + 1).padStart(2, "0")}.mp4`));
});
