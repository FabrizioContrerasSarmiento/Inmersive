import { seededRandom } from "./fireflyPuzzle.js";

export const towerSteps = [8, 11, 14];
export const towerMarks = [8, 11, 18];
export const towerRunes = [
  { id: "llama", name: "Llama" }, { id: "luna", name: "Luna" },
  { id: "ojo", name: "Ojo" }, { id: "corona", name: "Corona" },
];
const key = ({ x, y }) => `${x},${y}`;
function shuffle(items, random) { return items.map((item) => ({ item, rank: random() })).sort((a, b) => a.rank - b.rank).map(({ item }) => item); }
export function createTowerTrial(seed, stage) {
  const random = seededRandom(seed + stage * 6311);
  const path = [{ x: 0, y: 5 }];
  const visited = new Set([key(path[0])]);
  function grow() {
    if (path.length === towerSteps[stage] + 1) return true;
    const here = path.at(-1);
    const options = shuffle([{ x: here.x + 1, y: here.y }, { x: here.x - 1, y: here.y }, { x: here.x, y: here.y - 1 }, { x: here.x, y: here.y + 1 }], random);
    for (const point of options) {
      if (point.x < 0 || point.x > 5 || point.y < 0 || point.y > 5 || visited.has(key(point))) continue;
      path.push(point); visited.add(key(point));
      if (grow()) return true;
      visited.delete(key(point)); path.pop();
    }
    return false;
  }
  grow();
  const other = shuffle(Array.from({ length: 36 }, (_, i) => ({ x: i % 6, y: Math.floor(i / 6) })).filter((point) => !visited.has(key(point))), random);
  return { path, obstacles: other.slice(0, 3 + stage), burned: other.slice(3 + stage, 6 + stage * 2), order: shuffle(towerRunes, random), runes: shuffle(towerRunes, random) };
}
// A full breath is always announced. Standing still is safe, including on
// ordinary steps; only movement during a flame or onto a false step fails.
export function towerLight(ms, stage) {
  const preview = 8000 + stage * 2000;
  if (ms < 1200) return { mode: "prepare", preview: true, lit: false };
  if (ms < 1200 + preview) return { mode: "preview", preview: true, lit: true };
  const cycle = (ms - 1200 - preview) % 12500;
  return { mode: cycle < 9000 ? "walk" : cycle < 10500 ? "warning" : "fire", preview: false, lit: cycle >= 10500 };
}
