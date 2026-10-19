import { seededRandom } from "./fireflyPuzzle.js";

export const cipherSigns = [
  { id: "runa", glyph: "ᛟ", concept: "MEMORIA", clue: "La primera luz del pantano guardó lo que nadie debía olvidar." },
  { id: "cebolla", glyph: "❧", concept: "CAPAS", clue: "El corazón encantado escondía pieles una dentro de otra." },
  { id: "bosque", glyph: "♧", concept: "CAMINO", clue: "Entre las ramas falsas, sólo una huella llevaba adelante." },
  { id: "corona", glyph: "♛", concept: "REINO", clue: "Tras los guardias, las torres obedecen a una sola corona." },
];
export const falseSigns = [{ id: "eco-runa", glyph: "ᛝ" }, { id: "eco-corona", glyph: "♜" }];
export const compass = ["norte", "este", "sur", "oeste"];
export const DIRECTION_ROTATIONS = Object.freeze({ norte: 0, este: 90, sur: 180, oeste: 270 });
export const directionForTurn = (turn) => {
  const name = compass[((turn % 4) + 4) % 4];
  return { name, rotation: DIRECTION_ROTATIONS[name], arrow: ["↑", "→", "↓", "←"][DIRECTION_ROTATIONS[name] / 90] };
};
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
  const pieces = shuffle([...cipherSigns, ...falseSigns].map((item) => ({ ...item, initialTurn: Math.floor(random() * 4) })), random);
  const sealOrder = ["runa", "cebolla", "bosque", "corona"];
  const sealTurns = shuffle([0, 1, 2, 3], random);
  const variant = Math.floor(random() * 2);
  const phrase = variant ? ["bosque", "runa", "corona"] : ["runa", "bosque", "corona"];
  const phraseTurns = shuffle([0, 1, 2, 3], random).slice(0, 3);
  return { signs, pieces, sealOrder, sealTurns, phrase, phraseTurns, variant };
}
export function acceptsRoyalSeal(puzzle, slot, id, turn) {
  return puzzle.sealOrder[slot] === id && puzzle.sealTurns[slot] === turn % 4;
}
export function acceptsRoyalPhrase(puzzle, selected) {
  return selected.length === 3 && selected.every((item, index) => item?.id === puzzle.phrase[index] && item.turn % 4 === puzzle.phraseTurns[index]);
}

export function royalPhraseText(puzzle) {
  const words = puzzle.phrase.map(id => cipherSigns.find(sign => sign.id === id).concept);
  return puzzle.variant ? `EL ${words[0]} DEVUELVE LA ${words[1]} AL ${words[2]}` : `LA ${words[0]} ABRE EL ${words[1]} AL ${words[2]}`;
}
