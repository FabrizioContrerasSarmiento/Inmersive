import { seededRandom } from "./fireflyPuzzle.js";

export const fireMarks = [1, 2, 3];
export const normalizeShieldAngle = (value) => ((value % 180) + 180) % 180;
export const snapShieldAngle = (value) => normalizeShieldAngle(Math.round(value / 2.5) * 2.5);
const radians = (degrees) => degrees * Math.PI / 180;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const subtract = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
const along = (p, d, t) => ({ x: p.x + d.x * t, y: p.y + d.y * t });

export function createFirePuzzle(seed, stage) {
  const random = seededRandom(seed);
  const positions = [
    [[320, 360]],
    [[270, 460], [270, 180], [650, 180]],
    [[230, 480], [230, 170], [520, 170], [520, 400]],
  ][stage];
  const destinations = [[[320, 100]], [[650, 50], [650, 460]], [[820, 400], [740, 180], [780, 550]]][stage];
  const shields = positions.map(([x, y], index) => ({ id: `shield-${index}`, x, y, length: stage === 2 && index > 1 ? 86 : 110, initialAngle: Math.floor(random() * 12) * 15, heats: stage === 2 && index > 1 }));
  const rocks = stage === 0 ? [] : stage === 1 ? [{ x: 410, y: 380, w: 65, h: 170 }, { x: 80, y: 100, w: 80, h: 120 }] : [{ x: 340, y: 430, w: 75, h: 140 }, { x: 90, y: 100, w: 60, h: 180 }, { x: 630, y: 40, w: 90, h: 80 }];
  return { source: { x: 40, y: stage === 0 ? 360 : stage === 1 ? 460 : 480 }, shields, rocks, braziers: destinations.map(([x, y], index) => ({ id: `brazier-${index}`, x, y, radius: stage === 2 ? 23 : 29, order: index + 1 })) };
}

function raySegment(origin, direction, a, b) {
  const edge = subtract(b, a), delta = subtract(a, origin), denominator = cross(direction, edge);
  if (Math.abs(denominator) < 1e-8) return null;
  const distance = cross(delta, edge) / denominator, fraction = cross(delta, direction) / denominator;
  return distance > .05 && fraction >= 0 && fraction <= 1 ? distance : null;
}
function rayCircle(origin, direction, center, radius) {
  const delta = subtract(origin, center), projection = delta.x * direction.x + delta.y * direction.y;
  const discriminant = projection * projection - (delta.x * delta.x + delta.y * delta.y - radius * radius);
  if (discriminant < 0) return null;
  const near = -projection - Math.sqrt(discriminant);
  return near > .05 ? near : null;
}
export function shieldEndpoints(shield, angle) {
  const tangent = { x: Math.cos(radians(angle)), y: Math.sin(radians(angle)) };
  return [along(shield, tangent, -shield.length / 2), along(shield, tangent, shield.length / 2)];
}
export function reflectFire(direction, angle) {
  const normal = { x: -Math.sin(radians(angle)), y: Math.cos(radians(angle)) };
  const dot = direction.x * normal.x + direction.y * normal.y;
  return { x: direction.x - 2 * dot * normal.x, y: direction.y - 2 * dot * normal.y };
}
export function traceDragonFire(puzzle, angles) {
  let origin = puzzle.source, direction = { x: 1, y: 0 }, previous = null;
  const segments = [], shieldIds = [];
  for (let bounce = 0; bounce < 12; bounce++) {
    let hit = { distance: 1600, kind: "wall" };
    function consider(distance, kind, object) { if (distance !== null && distance < hit.distance) hit = { distance, kind, object }; }
    for (const [a, b] of [[{ x: 0, y: 0 }, { x: 1000, y: 0 }], [{ x: 1000, y: 0 }, { x: 1000, y: 600 }], [{ x: 1000, y: 600 }, { x: 0, y: 600 }], [{ x: 0, y: 600 }, { x: 0, y: 0 }]]) consider(raySegment(origin, direction, a, b), "wall");
    for (const rock of puzzle.rocks) {
      const corners = [{ x: rock.x, y: rock.y }, { x: rock.x + rock.w, y: rock.y }, { x: rock.x + rock.w, y: rock.y + rock.h }, { x: rock.x, y: rock.y + rock.h }];
      corners.forEach((point, i) => consider(raySegment(origin, direction, point, corners[(i + 1) % 4]), "stone", rock));
    }
    for (const brazier of puzzle.braziers) consider(rayCircle(origin, direction, brazier, brazier.radius), "brazier", brazier);
    for (const shield of puzzle.shields) if (shield.id !== previous) consider(raySegment(origin, direction, ...shieldEndpoints(shield, angles[shield.id])), "shield", shield);
    const end = along(origin, direction, hit.distance);
    segments.push({ from: origin, to: end });
    if (hit.kind !== "shield") return { segments, shieldIds, stopped: hit.kind, targetId: hit.kind === "brazier" ? hit.object.id : null };
    shieldIds.push(hit.object.id);
    direction = reflectFire(direction, angles[hit.object.id]);
    previous = hit.object.id; origin = along(end, direction, .1);
  }
  return { segments, shieldIds, stopped: "loop", targetId: null };
}
export function acceptsDragonFire(puzzle, result, litCount) {
  return result.targetId === puzzle.braziers[litCount]?.id && puzzle.shields.every(shield => result.shieldIds.includes(shield.id));
}

// Derive the shield angles from the same source, centers and target used by the ray tracer.
export function fireShieldHints(puzzle, targetIndex) {
  const points = [puzzle.source, ...puzzle.shields, puzzle.braziers[targetIndex]];
  if (points.some(point => !point)) return [];
  const angles = Object.fromEntries(puzzle.shields.map((shield, index) => {
    const incoming = Math.atan2(shield.y - points[index].y, shield.x - points[index].x);
    const outgoing = Math.atan2(points[index + 2].y - shield.y, points[index + 2].x - shield.x);
    return [shield.id, snapShieldAngle((incoming + outgoing) * 90 / Math.PI + 180)];
  }));
  const result = traceDragonFire(puzzle, angles);
  if (!acceptsDragonFire(puzzle, result, targetIndex)) return [];
  const directions = [
    { arrow: "→", name: "Este" }, { arrow: "↘", name: "Sureste" },
    { arrow: "↓", name: "Sur" }, { arrow: "↙", name: "Suroeste" },
    { arrow: "←", name: "Oeste" }, { arrow: "↖", name: "Noroeste" },
    { arrow: "↑", name: "Norte" }, { arrow: "↗", name: "Noreste" },
  ];
  return puzzle.shields.map(shield => {
    const bounce = result.shieldIds.indexOf(shield.id);
    const segment = result.segments[bounce + 1];
    const octant = (Math.round(Math.atan2(segment.to.y - segment.from.y, segment.to.x - segment.from.x) * 4 / Math.PI) + 8) % 8;
    return { id: shield.id, angle: angles[shield.id], ...directions[octant] };
  });
}
// Preview only the first reflection, never the full route or the correct angles.
export function firstFirePreview(result) {
  if (!result.shieldIds.length || result.segments.length < 2) return null;
  const segment = result.segments[1], dx = segment.to.x - segment.from.x, dy = segment.to.y - segment.from.y;
  const scale = Math.min(1, 90 / Math.hypot(dx, dy));
  return { from: segment.from, to: { x: segment.from.x + dx * scale, y: segment.from.y + dy * scale } };
}

// Each shield has its own short entry and reflected exit guide. The live trace
// remains authoritative for whether the fire actually reaches that shield.
export function shieldPreviewSegments(puzzle, angles, length = 90) {
  return puzzle.shields.map((shield, index) => {
    const previous = index === 0 ? puzzle.source : puzzle.shields[index - 1];
    const dx = shield.x - previous.x, dy = shield.y - previous.y;
    const distance = Math.hypot(dx, dy);
    const incoming = { x: dx / distance, y: dy / distance };
    const outgoing = reflectFire(incoming, angles[shield.id]);
    return {
      id: shield.id,
      incoming: { from: along(shield, incoming, -length), to: { x: shield.x, y: shield.y } },
      outgoing: { from: { x: shield.x, y: shield.y }, to: along(shield, outgoing, length) },
    };
  });
}
