"use client";

import { useState } from "react";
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
  const { playSound } = useNarrative();

  function blockedMessage(chapter, index) {
    return `${chapter.label}, sellado hasta recuperar ${chapters[index - 1].clueLabel}`;
  }

  function reportBlocked(chapter, index) {
    const message = blockedMessage(chapter, index);
    setAnnouncement(message);
    playSound("seal");
  }

  return <section className="enchanted-map" aria-label="El mapa encantado">
    <div className="map-artboard">
      <Image className="map-art" src="/mapa-encantado.png" alt="Mapa encantado con El Pantano, Duloc y el Castillo del Dragón" fill sizes="100vw" preload />
      {chapters.map((chapter, index) => {
        const region = regions[chapter.id];
        const unlocked = isChapterUnlocked(index, discovered);
        const tooltip = unlocked ? region.label : `${region.label} · Sellado`;
        const shared = { className: "map-hotspot", style: region.style, "data-tooltip": tooltip, "data-cursor": unlocked ? "VIAJAR" : "SELLADO" };
        return unlocked
          ? <Link {...shared} key={chapter.id} href={`/archivo/${chapter.id}`} aria-label={`Viajar a ${region.label}`}><span className="visually-hidden">Viajar a {region.label}</span></Link>
          : <button {...shared} key={chapter.id} type="button" aria-disabled="true" aria-label={blockedMessage(chapter, index)} onClick={() => reportBlocked(chapter, index)}><span className="visually-hidden">{blockedMessage(chapter, index)}</span></button>;
      })}
    </div>
    <p className="visually-hidden" role="status" aria-live="polite">{announcement}</p>
  </section>;
}
