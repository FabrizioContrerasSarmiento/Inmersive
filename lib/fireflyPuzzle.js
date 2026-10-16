export const swampSymbols = [
  { id: "hoja", name: "Hoja", glyph: "❧", riddle: "Nací en lo alto; el otoño me dejó a tus pies.", hint: "Buscá una nervadura: una rama pequeña dentro de una forma viva." },
  { id: "luna", name: "Luna", glyph: "☽", riddle: "Me falta un bocado y aun así alumbro la noche.", hint: "Una curva abraza el hueco que le dejó la oscuridad." },
  { id: "raiz", name: "Raíz", glyph: "⋔", riddle: "Bebo bajo tierra sin tener boca.", hint: "Un tallo se divide hacia abajo, buscando agua." },
  { id: "gota", name: "Gota", glyph: "♢", riddle: "Caigo del cielo y agrando el pantano.", hint: "Una punta arriba; una curva redonda abajo." },
  { id: "sol", name: "Sol", glyph: "☼", riddle: "Cuando regreso, la luna cierra los ojos.", hint: "Las puntas rodean un centro entero, sin mordidas." },
  { id: "espina", name: "Espina", glyph: "ϟ" },
  { id: "corona", name: "Corona", glyph: "♛" },
  { id: "llama", name: "Llama", glyph: "♧" },
  { id: "ojo", name: "Ojo", glyph: "◉" },
];
const falseRunes = [
  { id: "hoja-eco", name: "Hoja mellada" },
  { id: "luna-eco", name: "Luna partida" },
  { id: "gota-eco", name: "Gota invertida" },
  { id: "sol-eco", name: "Sol vacío" },
];
export function seededRandom(seed) {
  let value = seed >>> 0;
  return () => { value = (Math.imul(1664525, value) + 1013904223) >>> 0; return value / 4294967296; };
}
function shuffle(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
  return result;
}
export function createFireflyPuzzle(seed, stage) {
  const random = seededRandom(seed + stage * 151);
  const order = shuffle(swampSymbols.slice(0, 5), random);
  if (stage === 2) {
    const candidates = shuffle([...swampSymbols.slice(0, 5), ...falseRunes], random);
    const offset = random() * Math.PI * 2;
    const sites = shuffle(Array.from({ length: 9 }, (_, index) => {
      const angle = offset + index * Math.PI * 2 / 9;
      return { x: .5 + .38 * Math.cos(angle), y: .5 + .38 * Math.sin(angle) };
    }), random);
    return { order, targets: candidates.map((symbol, index) => ({ ...symbol, ...sites[index], tilt: Math.floor(random() * 12) - 6 })) };
  }
  const candidates = shuffle(swampSymbols.slice(0, stage ? 9 : 8), random);
  const sites = shuffle(Array.from({ length: 9 }, (_, i) => ({ x: .15 + (i % 3) * .35, y: .16 + Math.floor(i / 3) * .34 })), random);
  return { order, targets: candidates.map((symbol, index) => ({ ...symbol, ...sites[index], tilt: Math.floor(random() * 18) - 9 })) };
}
