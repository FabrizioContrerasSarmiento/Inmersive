import { levels } from "./levels.js";

// Public values are included by Next.js when the deployment is built.
const FILM_BASE_URL = (process.env.NEXT_PUBLIC_FILM_BASE_URL || "").trim().replace(/\/+$/, "");
export const filmMediaUrl = (filename, base = FILM_BASE_URL) => {
  const prefix = base.trim().replace(/\/+$/, "") || "/video/fragments";
  return `${prefix}/${encodeURIComponent(filename)}`;
};

const CUTS = [
  ["00:00:00", "00:11:51", 711],
  ["00:11:51", "00:23:43", 712],
  ["00:23:43", "00:35:34", 711],
  ["00:35:34", "00:47:26", 712],
  ["00:47:26", "00:59:17", 711],
  ["00:59:17", "01:11:09", 712],
  ["01:11:09", "01:23:00", 711],
];

export const filmFragments = Object.freeze(Object.fromEntries(levels.map((level, index) => {
  const number = String(index + 1).padStart(2, "0");
  const [start, end, duration] = CUTS[index];
  return [level.id, Object.freeze({
    levelId: level.id,
    number: index + 1,
    start,
    end,
    duration,
    src: filmMediaUrl(`shrek-nivel-${number}.mp4`),
  })];
})));

export const filmFragmentFor = (levelId) => filmFragments[levelId] || null;

export const filmContinuationDestination = (allLevelsCompleted) =>
  allLevelsCompleted ? "/final" : "/mapa";
