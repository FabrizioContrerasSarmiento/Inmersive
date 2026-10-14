"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import Link from "next/link";
import { chapters, isChapterUnlocked } from "@/data/chapters";
import { useNarrative } from "@/components/NarrativeRuntime";

export default function RealmMap({ discovered }) {
  const map = useRef(null);
  const { playSound } = useNarrative();
  const unlocked = (index) => isChapterUnlocked(index, discovered);
  const progress = chapters.filter((chapter) => discovered.has(chapter.clueId)).length;
  useEffect(() => {
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      map.current.querySelectorAll(".map-roads .revealed").forEach((path, index) => {
        const length = path.getTotalLength();
        gsap.fromTo(path, { strokeDasharray: length, strokeDashoffset: length }, { strokeDashoffset: 0, duration: 1.25, delay: .3 + index * .35, ease: "power1.inOut" });
      });
      const newest = map.current.querySelector(`.place-${chapters[Math.min(progress, 2)].id}.is-revealed .map-pin`);
      if (newest) gsap.fromTo(newest, { scale: .85, filter: "brightness(1)" }, { scale: 1.08, filter: "brightness(1.25)", duration: .85, delay: .6, repeat: 3, yoyo: true, clearProps: "all", onStart: () => { if (progress) playSound("seal"); } });
    });
    return () => media.revert();
  }, [progress, playSound]);
  return (
    <section className="enchanted-map" ref={map} aria-labelledby="map-title">
      <div className="map-inscription"><span className="folio">Atlas de las páginas perdidas</span><h1 id="map-title">El mapa encantado</h1><p>Una página revela el siguiente camino.</p></div>
      <svg className="map-drawing" viewBox="0 0 1000 700" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <pattern id="map-hatch" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M0 10L10 0" stroke="currentColor" strokeWidth=".5" opacity=".25" /></pattern>
          <symbol id="pine" viewBox="0 0 30 50"><path d="M15 1L5 20H10L1 35H13V48H17V35H29L20 20H25Z" fill="none" stroke="currentColor" strokeWidth="1.3" /></symbol>
        </defs>
        <path className="terrain" d="M-30 180Q120 220 130 350T290 700M-30 210Q90 230 100 370T260 730M-30 235Q65 250 75 400T235 730M800-30Q710 130 840 230T1040 500M830-30Q740 120 865 205T1060 450M860-30Q780 100 890 180T1090 420" />
        <path className="river-bank" d="M480-20C420 110 640 150 500 290S320 420 490 480S580 630 460 720" />
        <path className="river" d="M480-20C420 110 640 150 500 290S320 420 490 480S580 630 460 720" />
        <path d="M590 30L650 160H530ZM665 55L735 180H590ZM755 25L840 185H690Z" fill="url(#map-hatch)" stroke="currentColor" opacity=".3" />
        <g opacity=".42">{Array.from({length: 22}, (_, i) => <use key={i} href="#pine" x={90 + (i % 6) * 36} y={350 + Math.floor(i / 6) * 42} width="25" height="43" />)}</g>
        <g className="map-roads"><path className={unlocked(1) ? "revealed" : ""} d="M240 465C350 550 410 430 480 385S540 320 575 305" /><path className={unlocked(2) ? "revealed" : ""} d="M575 305C680 370 790 320 760 240S770 170 805 160" /></g>
        <g className="map-etching"><path d="M201 437V391L238 363L275 391V437ZM194 392L238 357L284 392M228 437V408H249V437" /><path d="M533 281V230H552V213H570V230H591V213H610V230H629V281M550 281V256H566V281M589 281V256H605V281" /><path d="M776 144V95L766 95L791 63L815 95H805V144M814 144V112H846V144M822 110V76L837 76V110M829 76V53L855 63L829 69" /></g>
      </svg>
      <span className="map-compass" aria-hidden="true">N<br />✧<br /><small>S</small></span>
      {chapters.map((chapter, index) => <div className={`map-place place-${chapter.id} ${unlocked(index) ? "is-revealed" : "is-sealed"}`} key={chapter.id}>
        {unlocked(index) ? <Link href={`/archivo/${chapter.id}`} className="map-destination" data-cursor="VIAJAR" data-magnetic><span className="map-pin" aria-hidden="true">{discovered.has(chapter.clueId) ? "✦" : "◇"}</span><span>{chapter.label}</span><small>{discovered.has(chapter.clueId) ? "Página recuperada" : "Seguir este rastro"}</small></Link> : <button className="map-destination" data-cursor="SELLADO" aria-disabled="true" aria-label={`${chapter.label}, bloqueado hasta recuperar ${chapters[index - 1].clueLabel}`}><span className="map-pin" aria-hidden="true">×</span><span>{chapter.label}</span><small>Sellado · falta la página {index}</small></button>}
      </div>)}
      <details className="map-index"><summary>Índice de destinos</summary><ol>{chapters.map((chapter, index) => <li key={chapter.id}>{unlocked(index) ? <Link href={`/archivo/${chapter.id}`}>{chapter.label}{discovered.has(chapter.clueId) ? " · recuperada" : " · viajar"}</Link> : <span>{chapter.label} · sellado hasta recuperar {chapters[index - 1].clueLabel.toLowerCase()}</span>}</li>)}</ol></details>
      <Link href="/final" className="map-ending" data-cursor={progress === 3 ? "VIAJAR" : "SELLADO"}><span aria-hidden="true">✦</span>{progress === 3 ? "El final te espera" : "El final permanece sellado"}</Link>
    </section>
  );
}
