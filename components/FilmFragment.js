"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useNarrative } from "@/components/NarrativeRuntime";

export default function FilmFragment({ fragment, continueTo, onNavigate }) {
  const videoRef = useRef(null);
  const playButtonRef = useRef(null);
  const [status, setStatus] = useState("loading");
  const [playBlocked, setPlayBlocked] = useState(false);
  const [slow, setSlow] = useState(false);
  const { beginMedia, enableSound, endMedia, soundEnabled } = useNarrative();
  const initialSoundEnabled = useRef(soundEnabled);
  const [fragmentAudioEnabled, setFragmentAudioEnabled] = useState(soundEnabled);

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
    document.body.style.overflow = "hidden";
    if (video) {
      video.src = fragment.src;
      video.muted = !initialSoundEnabled.current;
      video.focus({ preventScroll: true });
      void attemptPlayback();
    }
    const slowTimer = window.setTimeout(() => setSlow(true), 8000);
    return () => {
      window.clearTimeout(slowTimer);
      if (video) {
        video.pause();
        video.removeAttribute("src");
        video.load();
      }
      document.body.style.overflow = previousOverflow;
      endMedia();
    };
  }, [attemptPlayback, beginMedia, endMedia, fragment.src]);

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

  const finished = status === "ended" || status === "error";
  const finalDestination = continueTo === "/final";

  return <section className="film-fragment" aria-labelledby="film-fragment-title">
    <header className="film-fragment-header">
      <div>
        <span>Fragmento {fragment.number} de 7</span>
        <h2 id="film-fragment-title">La historia continúa</h2>
      </div>
      <button type="button" className="film-skip" onClick={() => onNavigate("/mapa")}>Saltar fragmento y volver al mapa</button>
    </header>

    <div className="film-stage" data-status={status}>
      <video
        ref={videoRef}
        controls
        playsInline
        preload="metadata"
        width="1280"
        height="720"
        aria-label={`Fragmento de película correspondiente al nivel ${fragment.number}`}
        onCanPlay={() => { setSlow(false); setStatus((current) => ["ended", "error"].includes(current) ? current : "ready"); }}
        onPlaying={() => { setSlow(false); setPlayBlocked(false); setStatus("playing"); }}
        onWaiting={() => setStatus((current) => ["ended", "error"].includes(current) ? current : "loading")}
        onVolumeChange={(event) => setFragmentAudioEnabled(!event.currentTarget.muted && event.currentTarget.volume > 0)}
        onEnded={() => setStatus("ended")}
        onError={() => { setSlow(false); setPlayBlocked(false); setStatus("error"); }}
      >
        <track src={fragment.subtitles} kind="subtitles" srcLang="es" label="Español" default />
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
        <h3>{status === "error" ? "El fragmento no pudo reproducirse" : "El fragmento terminó"}</h3>
        <p>{status === "error" ? "La victoria ya está guardada. El problema multimedia no bloquea tu recorrido." : "La página quedó a salvo. Elegí cómo seguir el viaje."}</p>
        <div>
          <button type="button" className="paper-tag" onClick={() => onNavigate(continueTo)}>{finalDestination ? "Continuar al epílogo" : "Continuar al mapa"} →</button>
          {finalDestination && <button type="button" className="ink-action" onClick={() => onNavigate("/mapa")}>Volver al mapa</button>}
        </div>
      </div>}
    </div>
  </section>;
}
