// Fixed patrol circuits with a seed-dependent starting beat. Every torch repeats
// its four poses, so players can watch and plan instead of guessing.
export const guardSectors = [
  { guards: [{ x: 3, y: 2, phase: 0 }], noise: [{ x: 2, y: 3 }], hides: [{ x: 2, y: 1 }, { x: 4, y: 3 }], walls: [{ x: 3, y: 0 }] },
  { guards: [{ x: 2, y: 1, phase: 0 }, { x: 4, y: 3, phase: 2 }], noise: [{ x: 1, y: 2 }, { x: 5, y: 2 }], hides: [{ x: 2, y: 3 }, { x: 4, y: 1 }], walls: [{ x: 3, y: 0 }, { x: 3, y: 4 }] },
  { guards: [{ x: 2, y: 1, phase: 0 }, { x: 4, y: 3, phase: 2 }, { x: 5, y: 1, phase: 1 }], noise: [{ x: 1, y: 2 }, { x: 2, y: 4 }, { x: 5, y: 3 }], hides: [{ x: 1, y: 4 }, { x: 3, y: 3 }, { x: 5, y: 4 }], walls: [{ x: 3, y: 0 }, { x: 4, y: 4 }] },
];
export const patrolDirections = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }];
export const patrolKey = ({ x, y }) => `${x},${y}`;
export function guardFacing(guard, beat, seed) {
  return patrolDirections[(beat + guard.phase + (seed % 4)) % 4];
}
export function inTorch(point, guard, beat, seed) {
  const direction = guardFacing(guard, beat, seed);
  const dx = point.x - guard.x, dy = point.y - guard.y;
  const forward = dx * direction.x + dy * direction.y;
  const lateral = Math.abs(dx * direction.y - dy * direction.x);
  return forward >= 0 && forward <= 2 && lateral <= (forward === 2 ? 1 : 0);
}
export function isWatched(point, sector, beat, seed, alertOrigin = null) {
  if (sector.hides.some((hide) => patrolKey(hide) === patrolKey(point))) return false;
  return sector.guards.some((guard) => inTorch(point, guard, beat, seed) ||
    (alertOrigin && Math.abs(guard.x - alertOrigin.x) + Math.abs(guard.y - alertOrigin.y) <= 3 && Math.abs(guard.x - point.x) + Math.abs(guard.y - point.y) <= 2));
}
export function canWalk(point, sector) {
  return point.x >= 0 && point.x < 7 && point.y >= 0 && point.y < 5 && !sector.walls.some((wall) => patrolKey(wall) === patrolKey(point)) && !sector.guards.some((guard) => patrolKey(guard) === patrolKey(point));
}
