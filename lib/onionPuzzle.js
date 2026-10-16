import { seededRandom } from "./fireflyPuzzle.js";

export const onionLayers = [
  { id: "corazon", name: "Corazón", symbol: "gota", hue: "#eed5a1" },
  { id: "savia", name: "Savia", symbol: "raiz", hue: "#dcc38b" },
  { id: "hoja", name: "Hoja", symbol: "hoja", hue: "#cbb77c" },
  { id: "noche", name: "Noche", symbol: "luna", hue: "#b8a56b" },
  { id: "alba", name: "Alba", symbol: "sol", hue: "#a28f58" },
  { id: "espina", name: "Espina", symbol: "espina", hue: "#887449" },
  { id: "corona", name: "Corona", symbol: "corona", hue: "#705b39" },
];

const corrupt = [
  { id: "eco-hoja", name: "Eco de hoja", symbol: "hoja-eco", hue: "#696650", falseLayer: true },
  { id: "eco-luna", name: "Eco de luna", symbol: "luna-eco", hue: "#64624f", falseLayer: true },
  { id: "eco-sol", name: "Eco de sol", symbol: "sol-eco", hue: "#5b604e", falseLayer: true },
];

function shuffled(items, random) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export function createOnionPuzzle(seed, stage) {
  const random = seededRandom(seed + stage * 1031);
  const order = onionLayers.slice(0, stage === 2 ? 7 : 5).map((layer, rank) => ({ ...layer, rank }));
  const candidates = stage === 0 ? order : [...order, ...corrupt];
  const pieces = shuffled(candidates.map((layer) => ({
    ...layer,
    initialTurn: stage === 0 ? 0 : 1 + Math.floor(random() * 3),
    initialTilt: Math.floor(random() * 19) - 9,
  })), random);
  return { order, pieces };
}

export function acceptsOnionPiece(puzzle, stage, placed, id, turn) {
  return puzzle.order[placed]?.id === id && (stage === 0 || turn % 4 === 0);
}
