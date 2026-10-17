import { DEBUG_UNLOCK_LEVELS } from "../lib/debugMode.js";

// Percentages belong to the original 16:9 atlas. Replace only this configuration
// when the seven-destination illustration is ready; never duplicate hotspots.
export const mapConfig = {
  image: "/mapa-encantado.png",
  alt: "Mapa encantado del pantano, los bosques, Duloc y el Castillo del Dragón",
  aspectRatio: "16 / 9",
};

export const levels = [
  { id: "luciernagas", title: "Luciérnagas del Pantano", world: "pantano", ready: true, phases: 3, attempts: 3, reward: "El rastro de la cebolla", phaseLabel: "Vigilia", completionCopy: "Cinco marcas, tres vigilias. Las raíces señalan el camino.", hotspot: { left: 6, top: 54, width: 19, height: 27 } },
  { id: "pantano", title: "Las capas de la cebolla", world: "pantano", ready: true, phases: 3, attempts: 3, clueId: "cebolla-encantada", reward: "Cebolla encantada", phaseLabel: "Capa", hotspot: { left: 26, top: 65, width: 18, height: 28 } },
  { id: "bosque", title: "El bosque de los caminos falsos", world: "pantano", ready: true, phases: 3, attempts: 3, reward: "Marca del Bosque", phaseLabel: "Tramo", hotspot: { left: 27, top: 33, width: 18, height: 27 } },
  { id: "guardias", title: "Los guardias de Duloc", world: "duloc", ready: true, phases: 3, attempts: 3, reward: "Sello de Duloc", phaseLabel: "Sector", hotspot: { left: 46, top: 57, width: 18, height: 28 } },
  { id: "duloc", title: "El código del pergamino real", world: "duloc", ready: true, phases: 3, attempts: 3, clueId: "pergamino-real", reward: "Pergamino real", phaseLabel: "Fase", hotspot: { left: 46, top: 25, width: 18, height: 27 } },
  { id: "torre", title: "La torre del dragón", world: "castillo", ready: true, phases: 3, attempts: 3, reward: "Fragmentos del espejo", phaseLabel: "Fase", hotspot: { left: 67, top: 39, width: 17, height: 29 } },
  { id: "castillo", title: "El espejo mágico", world: "castillo", ready: true, phases: 3, attempts: 3, clueId: "fragmento-espejo-magico", reward: "Fragmentos del espejo", phaseLabel: "Fase", hotspot: { left: 81, top: 7, width: 17, height: 28 } },
].map((level, index) => ({ ...level, number: index + 1, regionLabel: { pantano: "El pantano", duloc: "Duloc", castillo: "Castillo del Dragón" }[level.world], href: `/archivo/${level.id}`, targetSeconds: [120, 240] }));

export const levelById = (id) => levels.find((level) => level.id === id);
export const levelForPath = (path) => levels.find((level) => level.href === path.split("?")[0]);
export const isLevelAvailable = (id, completedLevels) => {
  const level = levels[completedLevels.length];
  return Boolean(level?.id === id && level.ready);
};

// The first trial remains replayable for visitors migrated from the original
// three-chapter story. Replaying cannot award another level or unlock a route.
export const canVisitLevel = (id, completedLevels) =>
  (DEBUG_UNLOCK_LEVELS && Boolean(levelById(id))) || isLevelAvailable(id, completedLevels) || (id === "luciernagas" && completedLevels.includes(id));
