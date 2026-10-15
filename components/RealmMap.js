"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { chapters, isChapterUnlocked } from "@/data/chapters";
import { useNarrative } from "@/components/NarrativeRuntime";

const regions = {
  pantano: { label: "El Pantano", style: { left: "3%", top: "38%", width: "39%", height: "56%" } },
  duloc: { label: "Duloc", style: { left: "36%", top: "23%", width: "34%", height: "45%" } },
  castillo: { label: "Castillo del Dragón", style: { left: "68%", top: "4%", width: "30%", height: "49%" } },
};

export default function RealmMap({ discovered }) {
  const [announcement, setAnnouncement] = useState("");
  const [activeBlocked, setActiveBlocked] = useState("");
  const { navigate, playSound } = useNarrative();

  function blockedMessage(index) {
    const previousRealm = index === 1 ? "Pantano" : "Duloc";
    return `Completá ${previousRealm} para desbloquearlo`;
  }

  function reportBlocked(chapter, index) {
    const message = blockedMessage(index);
    setAnnouncement(message);
    setActiveBlocked(chapter.id);
    playSound("seal");
  }

  function activateChapter(chapter, index) {
    if (!isChapterUnlocked(index, discovered)) {
      reportBlocked(chapter, index);
      return;
    }
    navigate(`/archivo/${chapter.id}`);
  }

  useEffect(() => {
    if (!activeBlocked) return;
    const timeout = window.setTimeout(() => setActiveBlocked(""), 2800);
    return () => window.clearTimeout(timeout);
  }, [activeBlocked]);

  return <section className="enchanted-map" aria-label="El mapa encantado">
    <div className="map-artboard">
      <Image className="map-art" src="/mapa-encantado.png" alt="Mapa encantado con El Pantano, Duloc y el Castillo del Dragón" fill sizes="100vw" preload />
      {chapters.map((chapter, index) => {
        const region = regions[chapter.id];
        const unlocked = isChapterUnlocked(index, discovered);
        const tooltip = unlocked ? region.label : blockedMessage(index);
        const messageId = `map-lock-${chapter.id}`;
        const shared = { className: "map-hotspot", style: region.style, "data-chapter": chapter.id, "data-tooltip": tooltip, "data-cursor": unlocked ? "VIAJAR" : "SELLADO", "data-revealed": activeBlocked === chapter.id };
        return <button key={chapter.id} {...shared} type="button" aria-disabled={unlocked ? undefined : "true"} aria-describedby={unlocked ? undefined : messageId} aria-label={unlocked ? `Viajar a ${region.label}` : `${region.label}. ${tooltip}`} title={tooltip} onClick={() => activateChapter(chapter, index)}>
          {unlocked ? <span className="visually-hidden">Viajar a {region.label}</span> : <span className="map-lock"><span className="map-lock-icon" aria-hidden="true">🔒</span><span id={messageId}>{tooltip}</span></span>}
        </button>;
      })}
    </div>
    <p className="visually-hidden" role="status" aria-live="polite">{announcement}</p>
  </section>;
}
