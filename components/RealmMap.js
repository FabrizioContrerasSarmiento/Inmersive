"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { levels, mapConfig, canVisitLevel } from "@/data/levels";
import { useNarrative } from "@/components/NarrativeRuntime";
import { DEBUG_UNLOCK_LEVELS } from "@/lib/debugMode";

const destinationMarks = { luciernagas: "LUCIÉRNAGAS", pantano: "CEBOLLA", bosque: "BOSQUE", guardias: "GUARDIAS", duloc: "PERGAMINO", torre: "TORRE", castillo: "ESPEJO" };

export default function RealmMap({ completedLevels }) {
  const [announcement, setAnnouncement] = useState("");
  const [activeBlocked, setActiveBlocked] = useState("");
  const { navigate, playSound } = useNarrative();
  const current = DEBUG_UNLOCK_LEVELS ? null : levels[completedLevels.length];
  function labelFor(level) {
    if (completedLevels.includes(level.id)) return `${level.title}. Este rastro ya está en el libro.`;
    if (level.id === current?.id && !level.ready) return `${level.title}. Este capítulo continúa en la próxima entrega.`;
    return `Primero completá ${current?.title || "el viaje"}.`;
  }
  useEffect(() => {
    if (!activeBlocked) return;
    const timeout = window.setTimeout(() => setActiveBlocked(""), 3500);
    return () => window.clearTimeout(timeout);
  }, [activeBlocked]);
  return <section className="enchanted-map" aria-label="El mapa encantado">
    <div className="map-artboard" style={{ aspectRatio: mapConfig.aspectRatio }}>
      <Image className="map-art" src={mapConfig.image} alt={mapConfig.alt} fill sizes="100vw" preload />
      {levels.map((level) => {
        const unlocked = canVisitLevel(level.id, completedLevels);
        const done = completedLevels.includes(level.id);
        const tooltip = unlocked ? `${done ? "Rejugar" : "Entrar a"} ${level.title}` : labelFor(level);
        const style = Object.fromEntries(Object.entries(level.hotspot).map(([key, value]) => [key, `${value}%`]));
        const shared = { className: "map-hotspot level-hotspot", style, "data-chapter": level.id, "data-tooltip": tooltip, "data-cursor": unlocked ? done ? "REJUGAR" : "VIAJAR" : done ? "RECORDADO" : "SELLADO", "data-revealed": activeBlocked === level.id };
        return <button key={level.id} {...shared} type="button" aria-disabled={unlocked ? undefined : "true"} aria-label={tooltip} onClick={() => {
          if (unlocked) { navigate(level.href); return; }
          setAnnouncement(tooltip); setActiveBlocked(level.id); playSound("seal");
        }}>
          {unlocked ? <span className="map-current-mark" aria-hidden="true">{done ? "REJUGAR" : "ENTRAR"} · {destinationMarks[level.id]}</span> : <span className="map-lock" aria-hidden="true">{done ? "❧" : "SELLADO"}</span>}
        </button>;
      })}
    </div>
    {current && !current.ready && <p className="map-continuation">El rastro quedó guardado. «{current.title}» continúa en la próxima entrega.</p>}
    {!current && <Link href="/final" className="map-epilogue ink-action">Abrir el epílogo →</Link>}
    <p className="visually-hidden" role="status" aria-live="polite">{announcement}</p>
  </section>;
}
