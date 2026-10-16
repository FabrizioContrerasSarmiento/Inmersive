import { seededRandom } from "./fireflyPuzzle.js";

export const forestSteps = [5, 7, 9];
export const forestPreviewMs = [5800, 6600, 7400];

const key = (point) => `${point.x},${point.y}`;
const around = ({ x, y }) => [
  { x: x + 1, y }, { x, y: y - 1 }, { x, y: y + 1 }, { x: x - 1, y },
].filter((point) => point.x >= 0 && point.x < 5 && point.y >= 0 && point.y < 5);

export function createForestTrail(seed, stage) {
  const random = seededRandom(seed + stage * 2161);
  for (let attempt = 0; attempt < 60; attempt++) {
    const path = [{ x: 0, y: 2 }];
    const visited = new Set([key(path[0])]);
    while (path.length <= forestSteps[stage]) {
      const here = path.at(-1);
      const choices = around(here).filter((point) => !visited.has(key(point)));
      if (!choices.length) break;
      const weights = choices.map((point) => point.x > here.x ? 2.1 : point.x < here.x ? .55 : 1.25);
      let pick = random() * weights.reduce((sum, value) => sum + value, 0);
      let selected = choices.at(-1);
      for (let index = 0; index < choices.length; index++) {
        pick -= weights[index];
        if (pick <= 0) { selected = choices[index]; break; }
      }
      path.push(selected);
      visited.add(key(selected));
    }
    if (path.length === forestSteps[stage] + 1) return { path, size: 5, steps: forestSteps[stage] };
  }
  // A deterministic path is retained if unusually many random walks dead-end.
  const fallback = [{ x: 0, y: 2 }, { x: 1, y: 2 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 3, y: 2 }, { x: 4, y: 2 }, { x: 4, y: 3 }, { x: 3, y: 3 }, { x: 2, y: 3 }];
  return { path: fallback.slice(0, forestSteps[stage] + 1), size: 5, steps: forestSteps[stage] };
}

export function adjacentForestSteps(a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1; }
export function forestDirection(a, b) {
  if (b.x > a.x) return "este";
  if (b.x < a.x) return "oeste";
  return b.y > a.y ? "sur" : "norte";
}
