export const chapters = [
  {
    id: "pantano", number: "01", label: "El pantano",
    eyebrow: "Página I · Más allá de las apariencias",
    title: "Los cuentos también tienen capas.",
    copy: "Entre raíces y niebla, el pantano guarda una página que el reino preferiría olvidar: nadie puede ser contado por su apariencia. Una cebolla encantada conserva sus palabras.",
    clueId: "cebolla-encantada", clueLabel: "Cebolla encantada",
    instruction: "Tocá la cebolla o usá «Abrir capa» ocho veces. Cada capa revela una palabra; la octava devuelve la primera página.",
    color: "#8fae52", accent: "#d9c078",
  },
  {
    id: "duloc", number: "02", label: "Duloc",
    eyebrow: "Página II · Un reino demasiado perfecto",
    title: "No todo cabe en un decreto.",
    copy: "Tras las puertas de Duloc, cada cuento parece tener un lugar asignado. Un pergamino real revela quién decidió las reglas y qué voces quedaron fuera de sus márgenes.",
    clueId: "pergamino-real", clueLabel: "Pergamino real",
    instruction: "El sol ilumina la corona; la corona guarda la llave. Presioná esos tres símbolos en ese orden.",
    color: "#cfaa55", accent: "#f0deac",
  },
  {
    id: "castillo", number: "03", label: "Castillo del Dragón",
    eyebrow: "Página III · Lo que el reflejo no cuenta",
    title: "Un reflejo no decide tu destino.",
    copy: "En una torre abandonada, un fragmento del espejo mágico guarda el último pasaje. Su reflejo pregunta si un final debe repetirse o si quienes lo habitan pueden escribir otro.",
    clueId: "fragmento-espejo-magico", clueLabel: "Fragmento del espejo mágico",
    instruction: "Girá el espejo hasta los 20° para llevar la luz a la marca dorada. Podés arrastrarlo, tocarlo o usar las flechas.",
    color: "#a49abe", accent: "#dfc77f",
  },
];

export function isChapterUnlocked(index, discovered) {
  return index >= 0 && chapters.slice(0, index).every((chapter) => discovered.has(chapter.clueId));
}
