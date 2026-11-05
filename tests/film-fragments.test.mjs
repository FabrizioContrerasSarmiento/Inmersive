import { spawnSync } from "node:child_process";
import test from "node:test";
import assert from "node:assert/strict";
import { levels } from "../data/levels.js";
import {
  filmAssetUrl,
  filmContinuationDestination,
  filmFragmentFor,
  filmFragments,
  filmMediaUrl,
  filmScenes,
  initialFilmFragment,
  normalizeFilmBaseUrl,
} from "../data/filmFragments.js";
import { completeDebugProgress, emptyDebugProgress } from "../lib/debugProgress.js";
import { completionSummary } from "../lib/levelCompletion.js";
import { completeProgress, emptyProgress, markInitialFilmSeen, normalizeProgress } from "../lib/progressModel.js";

test("the seven intact scenes move one place earlier in the journey", () => {
  assert.equal(filmScenes.length, 7);
  assert.equal(new Set(filmScenes.map((fragment) => fragment.src)).size, 7);
  assert.deepEqual(filmScenes.map(({ start, end, duration }) => ({ start, end, duration })), [
    { start: "00:00:00", end: "00:11:51", duration: 711 },
    { start: "00:11:51", end: "00:23:43", duration: 712 },
    { start: "00:23:43", end: "00:35:34", duration: 711 },
    { start: "00:35:34", end: "00:47:26", duration: 712 },
    { start: "00:47:26", end: "00:59:17", duration: 711 },
    { start: "00:59:17", end: "01:11:09", duration: 712 },
    { start: "01:11:09", end: "01:23:00", duration: 711 },
  ]);
  assert.equal(initialFilmFragment.number, 1);
  assert.deepEqual(Object.keys(filmFragments), levels.slice(0, -1).map((level) => level.id));
  for (const [index, level] of levels.slice(0, -1).entries()) {
    const fragment = filmFragmentFor(level.id);
    assert.equal(fragment.levelId, level.id);
    assert.equal(fragment.number, index + 2);
    assert.ok(fragment.src.endsWith(`/shrek-nivel-${String(index + 2).padStart(2, "0")}.mp4`));
    assert.equal(fragment.subtitles, undefined);
  }
  assert.equal(filmFragmentFor(levels.at(-1).id), null);
  assert.equal(filmFragmentFor("inventado"), null);
});

test("scene seven still returns to the map and only level seven opens the ending", () => {
  let progress = emptyDebugProgress();
  for (const level of levels.slice(0, -1)) progress = completeDebugProgress(progress, level.id);
  assert.equal(filmFragmentFor(levels.at(-2).id).number, 7);
  assert.equal(completionSummary(progress.completedLevels).allLevelsCompleted, false);
  assert.equal(filmContinuationDestination(false), "/mapa");
  progress = completeDebugProgress(progress, levels.at(-1).id);
  assert.equal(filmFragmentFor(levels.at(-1).id), null);
  assert.equal(filmContinuationDestination(completionSummary(progress.completedLevels).allLevelsCompleted), "/final");
});

test("the full journey survives reload and replay without skipping a level or duplicating a scene", () => {
  let progress = markInitialFilmSeen(emptyProgress(0, false, "journey"));
  progress = normalizeProgress(JSON.parse(JSON.stringify(progress)));
  assert.equal(progress.initialFilmSeen, true);
  for (const [index, level] of levels.slice(0, -1).entries()) {
    progress = completeProgress(progress, level.id);
    assert.equal(filmFragmentFor(level.id).number, index + 2);
    assert.equal(completionSummary(progress.completedLevels).allLevelsCompleted, false);
  }
  const replayed = completeProgress(progress, levels.at(-2).id);
  assert.strictEqual(replayed, progress);
  assert.equal(replayed.completedLevels.length, 6);
  const completed = completeProgress(replayed, levels.at(-1).id);
  assert.equal(filmFragmentFor(levels.at(-1).id), null);
  assert.equal(completionSummary(completed.completedLevels).allLevelsCompleted, true);
});

test("film assets use one normalized base URL and retain the local fallback", () => {
  assert.equal(normalizeFilmBaseUrl("  https://media.example/films///  "), "https://media.example/films");
  assert.equal(normalizeFilmBaseUrl("https:\\\\media.example\\films\\"), "https://media.example/films");
  assert.equal(
    filmAssetUrl("fragmento nº 1.mp4", "https://media.example/films/"),
    "https://media.example/films/fragmento%20n%C2%BA%201.mp4",
  );
  assert.equal(filmMediaUrl("shrek-nivel-01.mp4", ""), "/video/fragments/shrek-nivel-01.mp4");
});

test("the production variable selects remote URLs for all seven scenes", () => {
  const result = spawnSync(
    process.execPath,
    ["--input-type=module", "-e", "import { filmScenes } from './data/filmFragments.js'; console.log(JSON.stringify(filmScenes.map(({ src }) => src)))"],
    {
      env: { ...process.env, NEXT_PUBLIC_FILM_BASE_URL: "https://pub-example.r2.dev/fragments" },
      encoding: "utf8",
    },
  );
  assert.equal(result.status, 0, result.stderr);
  const urls = JSON.parse(result.stdout.trim());
  assert.equal(urls.length, 7);
  urls.forEach((url, index) => {
    assert.equal(url, `https://pub-example.r2.dev/fragments/shrek-nivel-${String(index + 1).padStart(2, "0")}.mp4`);
  });
});
