import { seededRandom } from "./fireflyPuzzle.js";

export const mirrorShards = [
  { id: "gota", name: "Gota", path: "M100 8 C50 8 18 52 18 120 L60 120 L72 108 L100 120 L100 82 L88 68 L100 52 Z", box: "12 2 94 124", x: .25, y: .25, markX: 65, markY: 65 },
  { id: "hoja", name: "Hoja", path: "M100 8 C150 8 182 52 182 120 L140 120 L128 132 L100 120 L100 82 L88 68 L100 52 Z", box: "82 2 106 136", x: .75, y: .25, markX: 140, markY: 65 },
  { id: "luna", name: "Luna", path: "M18 120 C18 188 50 232 100 232 L100 188 L112 172 L100 154 L100 120 L72 108 L60 120 Z", box: "12 102 106 136", x: .25, y: .75, markX: 65, markY: 175 },
  { id: "sol", name: "Sol", path: "M182 120 C182 188 150 232 100 232 L100 188 L112 172 L100 154 L100 120 L128 132 L140 120 Z", box: "94 114 94 124", x: .75, y: .75, markX: 140, markY: 175 },
];
export const shardGlyphs = { gota: "♢", hoja: "❧", luna: "☾", sol: "☼" };
export function createMirrorPuzzle(seed) {
  const random = seededRandom(seed);
  const shuffle = (items) => items.map((item) => ({ item, rank: random() })).sort((a, b) => a.rank - b.rank).map(({ item }) => item);
  const targets = shuffle([...mirrorShards.map((item) => ({ ...item, real: true })), ...mirrorShards.map((item) => ({ ...item, id: `${item.id}-eco`, real: false }))]).map((item, index) => ({ ...item, x: .13 + (index % 4) * .245, y: .26 + Math.floor(index / 4) * .48 }));
  // One shard per corner keeps every target reachable on small touch screens.
  const berths = shuffle([{ x: .14, y: .22 }, { x: .86, y: .22 }, { x: .14, y: .78 }, { x: .86, y: .78 }]);
  const pieces = shuffle(mirrorShards.map((item, index) => ({ ...item, turn: 1 + Math.floor(random() * 3), x: berths[index].x + (random() - .5) * .03, y: berths[index].y + (random() - .5) * .03, vx: 0, vy: 0 })));
  const code = shuffle(mirrorShards).slice(0, 3).map((item) => item.id);
  return { targets, pieces, code, dials: code.map((id) => (mirrorShards.findIndex((item) => item.id === id) + 1 + Math.floor(random() * 3)) % 4) };
}
export function fitsMirrorShard(id, slot, turn) { return id === slot && turn % 4 === 0; }
export function stepEscapingShard(piece, target, dt, reduced = false) {
  const step = Math.min(dt, .05);
  if (reduced) { if (target) { piece.x = target.x; piece.y = target.y; } piece.vx = 0; piece.vy = 0; return; }
  if (target) {
    piece.vx += ((target.x - piece.x) * 32 - piece.vx * 10) * step;
    piece.vy += ((target.y - piece.y) * 32 - piece.vy * 10) * step;
  } else {
    const dx = piece.x - .5, dy = piece.y - .5, length = Math.max(.1, Math.hypot(dx, dy));
    piece.vx += (dx / length * .03 - piece.vx * .8) * step;
    piece.vy += (dy / length * .03 - piece.vy * .8) * step;
  }
  piece.x += piece.vx * step; piece.y += piece.vy * step;
  for (const axis of ["x", "y"]) {
    if (piece[axis] < .09 || piece[axis] > .91) { piece[axis] = Math.max(.09, Math.min(.91, piece[axis])); piece[`v${axis}`] *= -.6; }
  }
}
export function finalMirrorCombination(code, dials, onionOpened, scrollRead, hasRelics) {
  return hasRelics && onionOpened === 3 && scrollRead && code.every((id, index) => mirrorShards[dials[index]]?.id === id);
}
