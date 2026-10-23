import { seededRandom } from './fireflyPuzzle.js';

export const hayTargets = [1, 3, 4];
export const CLEAR_THRESHOLD = .72;
export const hayObjects = {
  needle: { name: 'Aguja', description: 'Acero fino, punta aguda y un ojo ovalado por donde pasa el hilo.' },
  nail: { name: 'Clavo', description: 'Tiene una cabeza plana. No hay un ojo por donde pasar el hilo.' },
  thorn: { name: 'Espina', description: 'Es curva y de madera; no puede enhebrarse.' },
  bone: { name: 'Huesito', description: 'Pálido y redondo en las puntas. No tiene ojo ni filo.' },
  pin: { name: 'Alfiler', description: 'Brilla, pero su cabeza es redonda y maciza: no tiene ojo.' },
};
export function createHaystack(seed) {
  const random = seededRandom(Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b));
  const needle = Math.floor(random() * 12);
  const decoys = ['thorn', 'nail', 'bone', 'pin'];
  return Array.from({ length: 12 }, (_, index) => ({ index, kind: index === needle ? 'needle' : decoys[Math.floor(random() * decoys.length)], tilt: (random() - .5) * .9 }));
}
// Movement/held-key time clears straw; repeated clicks never add exposure.
export function brushHay(exposure, activeIndex, seconds) {
  return exposure.map((value, index) => Math.max(0, Math.min(1, value + seconds * (index === activeIndex ? .64 : -.035))));
}
export const canInspectHay = (exposure, index) => (exposure[index] || 0) >= CLEAR_THRESHOLD;
export function stitchFor(stage, index) {
  const count = hayTargets[stage];
  const x = 25 + index * (50 / (count - 1));
  return { x, y: stage === 1 ? 40 : 59, endX: x + (index % 2 ? -5 : 5), endY: stage === 1 ? 51 : 72 };
}
export function stitchProgress(stitch, point) {
  const dx = stitch.endX - stitch.x, dy = stitch.endY - stitch.y;
  const t = ((point.x - stitch.x) * dx + (point.y - stitch.y) * dy) / (dx * dx + dy * dy);
  const distance = Math.hypot(point.x - stitch.x - Math.max(0, Math.min(1, t)) * dx, point.y - stitch.y - Math.max(0, Math.min(1, t)) * dy);
  return { progress: Math.max(0, Math.min(1, t)), inside: distance <= 7 };
}
