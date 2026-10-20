import { seededRandom } from "./fireflyPuzzle.js";

export const cipherSigns = [
  { id: "runa", glyph: "ᛟ", concept: "MEMORIA", clue: "La primera luz del pantano guardó lo que nadie debía olvidar." },
  { id: "cebolla", glyph: "❧", concept: "CAPAS", clue: "El corazón encantado escondía pieles una dentro de otra." },
  { id: "bosque", glyph: "♧", concept: "CAMINO", clue: "Entre las ramas falsas, sólo una huella llevaba adelante." },
  { id: "corona", glyph: "♛", concept: "REINO", clue: "Tras los guardias, las torres obedecen a una sola corona." },
];
export const falseSigns = [{ id: "eco-runa", glyph: "ᛝ" }, { id: "eco-corona", glyph: "♜" }];
export const directions = Object.freeze([
  Object.freeze({ code: "north", angle: 0, name: "norte", arrow: "↑" }),
  Object.freeze({ code: "east", angle: 90, name: "este", arrow: "→" }),
  Object.freeze({ code: "south", angle: 180, name: "sur", arrow: "↓" }),
  Object.freeze({ code: "west", angle: 270, name: "oeste", arrow: "←" }),
]);
export const DIRECTION_ANGLES = Object.freeze(Object.fromEntries(directions.map(({ code, angle }) => [code, angle])));
export const directionForAngle = (angle) => directions.find((direction) => direction.angle === angle);
export const rotateAngle = (angle) => (angle + 90) % 360;
export const royalPhrase = Object.freeze([
  Object.freeze({ id: "runa", angle: DIRECTION_ANGLES.west }),
  Object.freeze({ id: "bosque", angle: DIRECTION_ANGLES.east }),
  Object.freeze({ id: "corona", angle: DIRECTION_ANGLES.north }),
]);
function shuffle(items, random) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}
export function createRoyalCipher(seed, stage) {
  const random = seededRandom(seed + stage * 3413);
  const signs = shuffle(cipherSigns, random);
  const pieces = shuffle([...cipherSigns, ...falseSigns].map((item) => ({ ...item, initialAngle: Math.floor(random() * 4) * 90 })), random);
  const sealOrder = ["runa", "cebolla", "bosque", "corona"];
  const sealAngles = shuffle(directions.map(({ angle }) => angle), random);
  return { signs, pieces, sealOrder, sealAngles };
}
export function acceptsRoyalSeal(puzzle, slot, id, angle) {
  return puzzle.sealOrder[slot] === id && puzzle.sealAngles[slot] === angle;
}
export function acceptsRoyalPhrase(selected) {
  return selected.length === royalPhrase.length && selected.every((item, index) => item?.id === royalPhrase[index].id && item.angle === royalPhrase[index].angle);
}

export function royalPhraseText() {
  const words = royalPhrase.map(({ id }) => cipherSigns.find((sign) => sign.id === id).concept);
  return `LA ${words[0]} ABRE EL ${words[1]} AL ${words[2]}`;
}
