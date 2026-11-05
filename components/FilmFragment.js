"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useNarrative } from "@/components/NarrativeRuntime";

export default function FilmFragment({
  fragment,
  continueTo,
  onNavigate,
  onComplete,
  title = "La historia continúa",
  completionTitle,
  completionMessage,
  continueLabel,
  skipLabel = "Saltar fragmento y volver al mapa",
  skipTo = "/mapa",
}) {
  const videoRef = useRef(null);
  const playButtonRef = useRef(null);
  const slowTimerRef = useRef(null);
  const completionRef = useRef(onComplete);
  const endedReportedRef = useRef(false);
  const [status, setStatus] = useState("loading");
  const [playBlocked, setPlayBlocked] = useState(false);
  const [slow, setSlow] = useState(false);
  const { beginMedia, enableSound, endMedia, soundEnabled } = useNarrative();
  const initialSoundEnabled = useRef(soundEnabled);
  const [fragmentAudioEnabled, setFragmentAudioEnabled] = useState(soundEnabled);

  useEffect(() => { completionRef.current = onComplete; }, [onComplete]);

  const scheduleSlowWarning = useCallback(() => {
    window.clearTimeout(slowTimerRef.current);
    slowTimerRef.current = window.setTimeout(() => setSlow(true), 8000);
  }, []);

  const attemptPlayback = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    try {
      await video.play();
      setPlayBlocked(false);
    } catch {
      setPlayBlocked(true);
      setStatus((current) => current === "error" ? current : "ready");
    }
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    const previousOverflow = document.body.style.overflow;
    beginMedia();
    endedReportedRef.current = false;
    document.body.style.overflow = "hidden";
    if (video) {
      video.src = fragment.src;
      video.muted = !initialSoundEnabled.current;
      video.focus({ preventScroll: true });
      void attemptPlayback();
    }
    scheduleSlowWarning();
    return () => {
      window.clearTimeout(slowTimerRef.current);
      if (video) {
        video.pause();
        video.removeAttribute("src");
        video.load();
      }
      document.body.style.overflow = previousOverflow;
      endMedia();
    };
  }, [attemptPlayback, beginMedia, endMedia, fragment.src, scheduleSlowWarning]);

  useEffect(() => {
    if (playBlocked) playButtonRef.current?.focus({ preventScroll: true });
  }, [playBlocked]);

  async function activateAudio() {
    await enableSound(true);
    const video = videoRef.current;
    if (video) {
      video.muted = false;
      video.volume = Math.max(video.volume, 0.75);
      setFragmentAudioEnabled(true);
      await attemptPlayback();
    }
  }

  function handleEnded() {
    window.clearTimeout(slowTimerRef.current);
    setStatus("ended");
    if (endedReportedRef.current) return;
    endedReportedRef.current = true;
    completionRef.current?.();
  }

  function retryPlayback() {
    const video = videoRef.current;
    if (!video) return;
    setSlow(false);
    setPlayBlocked(false);
    setStatus("loading");
    scheduleSlowWarning();
    video.load();
    void attemptPlayback();
  }

  const finished = status === "ended" || status === "error";
  const finalDestination = continueTo === "/final";
  const crossOrigin = /^https?:\/\//i.test(fragment.src) ? "anonymous" : undefined;

  return <section className="film-fragment" aria-labelledby="film-fragment-title">
    <header className="film-fragment-header">
      <div>
        <span>Fragmento {fragment.number} de 7</span>
        <h2 id="film-fragment-title">{title}</h2>
        {fragment.notice && <p className="film-context-note">{fragment.notice}</p>}
      </div>
      <button type="button" className="film-skip" onClick={() => onNavigate(skipTo)}>{skipLabel}</button>
    </header>

    <div className="film-stage" data-status={status}>
      <video
        ref={videoRef}
        controls
        crossOrigin={crossOrigin}
        playsInline
        preload="metadata"
        width="1280"
        height="720"
        aria-label={`Fragmento ${fragment.number} de la película`}
        onCanPlay={() => { window.clearTimeout(slowTimerRef.current); setSlow(false); setStatus((current) => ["ended", "error"].includes(current) ? current : "ready"); }}
        onPlaying={() => { setSlow(false); setPlayBlocked(false); setStatus("playing"); }}
        onWaiting={() => setStatus((current) => ["ended", "error"].includes(current) ? current : "loading")}
        onVolumeChange={(event) => setFragmentAudioEnabled(!event.currentTarget.muted && event.currentTarget.volume > 0)}
        onEnded={handleEnded}
        onError={() => { window.clearTimeout(slowTimerRef.current); setSlow(false); setPlayBlocked(false); setStatus("error"); }}
      >
        Tu navegador no puede reproducir este fragmento. Podés continuar la experiencia desde los controles de salida.
      </video>

      {!finished && status === "loading" && <p className="film-status" role="status">{slow ? "El fragmento está tardando en cargar. Podés esperar o volver al mapa." : "Preparando el fragmento…"}</p>}
      {!finished && playBlocked && <div className="film-prompt" role="status">
        <p>El navegador no inició la reproducción automáticamente.</p>
        <button ref={playButtonRef} type="button" className="paper-tag" onClick={attemptPlayback}>Reproducir fragmento</button>
      </div>}
      {!finished && !fragmentAudioEnabled && <button type="button" className="film-enable-audio" onClick={activateAudio}>Activar audio del fragmento</button>}

      {finished && <div className="film-finish" role={status === "error" ? "alert" : "status"}>
        <span aria-hidden="true">{status === "error" ? "◇" : "✦"}</span>
        <h3>{status === "error" ? "El fragmento no pudo reproducirse" : completionTitle || "El fragmento terminó"}</h3>
        <p>{status === "error" ? "El problema multimedia no bloquea tu recorrido. Podés reintentar o continuar." : completionMessage || fragment.completionMessage || "La página quedó a salvo. Elegí cómo seguir el viaje."}</p>
        <div>
          {status === "error" && <button type="button" className="ink-action" onClick={retryPlayback}>Reintentar video</button>}
          <button type="button" className="paper-tag" onClick={() => onNavigate(continueTo)}>{continueLabel || (finalDestination ? "Continuar al epílogo" : "Continuar al mapa")} →</button>
          {finalDestination && <button type="button" className="ink-action" onClick={() => onNavigate("/mapa")}>Volver al mapa</button>}
        </div>
      </div>}
    </div>
  </section>;
}
