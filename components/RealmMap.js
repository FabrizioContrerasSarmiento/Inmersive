"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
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
  const { playSound } = useNarrative();

  function blockedMessage(index) {
    return index === 1 ? "Primero encontrá la Cebolla encantada" : "Primero recuperá el Pergamino real";
  }

  function reportBlocked(chapter, index) {
    const message = blockedMessage(index);
    setAnnouncement(message);
    setActiveBlocked(chapter.id);
    playSound("seal");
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
        const shared = { className: "map-hotspot", style: region.style, "data-chapter": chapter.id, "data-tooltip": tooltip, "data-cursor": unlocked ? "VIAJAR" : "SELLADO", "data-revealed": activeBlocked === chapter.id };
        return unlocked
          ? <Link key={chapter.id} {...shared} href={`/archivo/${chapter.id}`} aria-label={`Viajar a ${region.label}`}><span className="visually-hidden">Viajar a {region.label}</span></Link>
          : <button key={chapter.id} {...shared} type="button" aria-disabled="true" aria-label={`${region.label}. ${blockedMessage(index)}`} onClick={() => reportBlocked(chapter, index)}><span className="map-seal" aria-hidden="true">SELLADO</span><span className="visually-hidden">{blockedMessage(index)}</span></button>;
      })}
    </div>
    <p className="visually-hidden" role="status" aria-live="polite">{announcement}</p>
  </section>;
}
