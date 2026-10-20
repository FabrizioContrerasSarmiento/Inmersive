export const expectedSolution = Object.freeze([
  Object.freeze({ symbolId: "memory", direction: "west" }),
  Object.freeze({ symbolId: "path", direction: "east" }),
  Object.freeze({ symbolId: "crown", direction: "north" }),
]);

export const phraseDirections = Object.freeze({
  north: Object.freeze({ label: "NORTE", arrow: "↑" }),
  east: Object.freeze({ label: "ESTE", arrow: "→" }),
  south: Object.freeze({ label: "SUR", arrow: "↓" }),
  west: Object.freeze({ label: "OESTE", arrow: "←" }),
});

const directionOrder = Object.freeze(["north", "east", "south", "west"]);

export function nextPhraseDirection(direction) {
  return directionOrder[(directionOrder.indexOf(direction) + 1) % directionOrder.length];
}

export const phraseSymbols = Object.freeze([
  Object.freeze({ sourceId: "runa", symbolId: "memory", glyph: "ᛟ", name: "MEMORIA" }),
  Object.freeze({ sourceId: "bosque", symbolId: "path", glyph: "ᛝ", name: "CAMINO" }),
  Object.freeze({ sourceId: "corona", symbolId: "crown", glyph: "♛", name: "REINO" }),
  Object.freeze({ sourceId: "cebolla", symbolId: "layers", glyph: "❧", name: "CAPAS" }),
  Object.freeze({ sourceId: "eco-runa", symbolId: "echo", glyph: "ᛞ", name: "ECO" }),
  Object.freeze({ sourceId: "eco-corona", symbolId: "tower", glyph: "♜", name: "TORRE" }),
]);

export function isCorrectRoyalPhrase(slots) {
  return Array.isArray(slots) && slots.length === expectedSolution.length && slots.every((slot, index) =>
    slot?.symbolId === expectedSolution[index].symbolId &&
    slot.direction === expectedSolution[index].direction
  );
}
