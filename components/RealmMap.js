"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { levels, mapConfig, canVisitLevel } from "@/data/levels";
import { useNarrative } from "@/components/NarrativeRuntime";
import { DEBUG_UNLOCK_LEVELS } from "@/lib/debugMode";
import { completionSummary } from "@/lib/levelCompletion";
import { persistenceText } from "@/lib/persistenceStatus";

const destinationMarks = { luciernagas: "LUCIÉRNAGAS", pantano: "CEBOLLA", bosque: "BOSQUE", guardias: "GUARDIAS", duloc: "PERGAMINO", torre: "TORRE", castillo: "ESPEJO" };
const RealmPortal = dynamic(() => import("@/components/RealmPortal"), { ssr: false, loading: () => <p className="portal-loading" role="status">El umbral despierta…</p> });

export default function RealmMap({
  accountName,
  completedLevels,
  firebaseConfigured,
  isAnonymous,
  legacyProgressAvailable,
  onDismissLegacy,
  onImportLegacy,
  onOpenAccount,
  onRetrySync,
  syncState,
}) {
  const [announcement, setAnnouncement] = useState("");
  const [activeBlocked, setActiveBlocked] = useState("");
  const { playSound } = useNarrative();
  const [portalLevel, setPortalLevel] = useState(null);
  const closePortal = useCallback(() => setPortalLevel(null), []);
  const current = DEBUG_UNLOCK_LEVELS ? null : levels[completedLevels.length];
  const { recoveredCount, allLevelsCompleted } = completionSummary(completedLevels);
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
    <aside className="map-account" aria-label="Cuenta y guardado de la aventura">
      <strong>{isAnonymous ? "Invitado" : accountName}</strong>
      <span data-state={syncState} role="status">{persistenceText(syncState, firebaseConfigured)}</span>
      {syncState === "error" && <button type="button" className="auth-text-button" onClick={onRetrySync}>Reintentar sincronización</button>}
      <button type="button" className="map-save-adventure" onClick={onOpenAccount}>{isAnonymous ? "Guardar mi aventura" : "Opciones de cuenta"}</button>
      {isAnonymous && firebaseConfigured && <small>Para recuperar esta aventura en otro dispositivo, vinculá una cuenta.</small>}
    </aside>
    {legacyProgressAvailable && <aside className="legacy-progress-offer" role="status">
      <p>Encontramos un progreso anterior en este dispositivo. ¿Querés incorporarlo a esta aventura?</p>
      <button type="button" onClick={onImportLegacy}>Incorporar progreso</button>
      <button type="button" onClick={onDismissLegacy}>No incorporar</button>
    </aside>}
    <div className="map-progress" aria-label="Páginas recuperadas">
      <p>PÁGINAS RECUPERADAS: {recoveredCount} / {levels.length}</p>
      <ol aria-label="Estado de los siete niveles">
        {levels.map((level) => {
          const done = completedLevels.includes(level.id);
          const state = done ? "completed" : canVisitLevel(level.id, completedLevels) ? "available" : "locked";
          return <li key={level.id} className="map-progress-seal" data-state={state} data-tooltip={level.title} title={level.title} tabIndex={0} aria-label={`Nivel ${level.number}: ${level.title}, ${done ? "completado" : state === "available" ? "disponible" : "bloqueado"}`}>
            <span className="map-progress-number">{level.number}</span>
            <span className="map-progress-mark" aria-hidden="true">{done ? "✓" : state === "locked" ? "🔒" : "✧"}</span>
          </li>;
        })}
      </ol>
    </div>
    <div className="map-artboard" style={{ aspectRatio: mapConfig.aspectRatio }}>
      <Image className="map-art" src={mapConfig.image} alt={mapConfig.alt} fill sizes="100vw" preload />
      {levels.map((level) => {
        const unlocked = canVisitLevel(level.id, completedLevels);
        const done = completedLevels.includes(level.id);
        const tooltip = unlocked ? `${done ? "Rejugar" : "Entrar a"} ${level.title}` : labelFor(level);
        const style = Object.fromEntries(Object.entries(level.hotspot).map(([key, value]) => [key, `${value}%`]));
        const shared = { className: "map-hotspot level-hotspot", style, "data-chapter": level.id, "data-tooltip": tooltip, "data-cursor": unlocked ? done ? "REJUGAR" : "VIAJAR" : done ? "RECORDADO" : "SELLADO", "data-revealed": activeBlocked === level.id };
        return <button key={level.id} {...shared} type="button" aria-disabled={unlocked ? undefined : "true"} aria-label={tooltip} onClick={() => {
          if (unlocked) { setPortalLevel(level); return; }
          setAnnouncement(tooltip); setActiveBlocked(level.id); playSound("seal");
        }}>
          {unlocked ? <span className="map-current-mark" aria-hidden="true">{done ? "REJUGAR" : "ENTRAR"} · {destinationMarks[level.id]}</span> : <span className="map-lock" aria-hidden="true">{done ? "❧" : "SELLADO"}</span>}
        </button>;
      })}
    </div>
    {current && !current.ready && <p className="map-continuation">El rastro quedó guardado. «{current.title}» continúa en la próxima entrega.</p>}
    {allLevelsCompleted && <Link href="/final" className="map-epilogue ink-action">Abrir el epílogo →</Link>}
    <Link href="/universo" className="map-universe-link"><span aria-hidden="true">✦</span> Explorar el universo</Link>
    <p className="visually-hidden" role="status" aria-live="polite">{announcement}</p>
    {portalLevel && canVisitLevel(portalLevel.id, completedLevels) && <RealmPortal level={portalLevel} onClose={closePortal} />}
  </section>;
}
