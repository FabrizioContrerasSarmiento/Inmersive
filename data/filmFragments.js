import { levels } from "./levels.js";

const CUTS = [
  ["00:00:00", "00:11:51", 711],
  ["00:11:51", "00:23:43", 712],
  ["00:23:43", "00:35:34", 711],
  ["00:35:34", "00:47:26", 712],
  ["00:47:26", "00:59:17", 711],
  ["00:59:17", "01:11:09", 712],
  ["01:11:09", "01:23:00", 711],
];

export const normalizeFilmBaseUrl = (value = "") =>
  value.trim().replaceAll("\\", "/").replace(/\/+$/, "");

// Public values are included by Next.js when the deployment is built.
const FILM_BASE_URL = normalizeFilmBaseUrl(process.env.NEXT_PUBLIC_FILM_BASE_URL);

export const filmAssetUrl = (fileName, baseUrl = FILM_BASE_URL) => {
  const encodedFileName = encodeURIComponent(fileName);
  const normalizedBaseUrl = normalizeFilmBaseUrl(baseUrl);
  return normalizedBaseUrl
    ? `${normalizedBaseUrl}/${encodedFileName}`
    : `/video/fragments/${encodedFileName}`;
};

// Keep the remote branch helper name available to existing consumers.
export const filmMediaUrl = filmAssetUrl;

export const filmScenes = Object.freeze(CUTS.map(([start, end, duration], index) => {
  const number = String(index + 1).padStart(2, "0");
  return Object.freeze({
    number: index + 1,
    start,
    end,
    duration,
    src: filmMediaUrl(`shrek-nivel-${number}.mp4`),
  });
}));

export const initialFilmFragment = filmScenes[0];

export const filmFragments = Object.freeze(Object.fromEntries(levels.slice(0, -1).map((level, index) => {
  const scene = filmScenes[index + 1];
  return [level.id, Object.freeze({
    ...scene,
    levelId: level.id,
    ...(scene.number === 7 ? {
      notice: "Todavía falta el último desafío para completar el libro.",
      completionMessage: "La película llegó a su último fragmento, pero la aventura todavía no terminó. Superá el último desafío para completar el libro.",
    } : {}),
  })];
})));

export const filmFragmentFor = (levelId) => filmFragments[levelId] || null;

export const filmContinuationDestination = (allLevelsCompleted) =>
  allLevelsCompleted ? "/final" : "/mapa";
