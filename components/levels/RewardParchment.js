"use client";
import { useCallback, useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { narrativePages } from '@/data/narrativePages';
import { levelRewards } from '@/data/levelRewards';
import { useNarrative } from '@/components/NarrativeRuntime';
import { useNarrator } from '@/components/NarratorManager';
import StoryDancer from '@/components/story/StoryDancer';
import FilmFragment from '@/components/FilmFragment';
import { filmFragmentFor } from '@/data/filmFragments';

export default function RewardParchment({ levelId, continueTo = '/mapa', onContinue }) {
  const page = narrativePages[levelId], reward = levelRewards[levelId], fragment = filmFragmentFor(levelId);
  const entrance = useRef(null);
  const panel = useRef(null), paper = useRef(null), continueButton = useRef(null), used = useRef(false);
  const [paused, setPaused] = useState(false), [step, setStep] = useState(0), [zoom, setZoom] = useState(false), [imageError, setImageError] = useState(false), [showFilm, setShowFilm] = useState(false);
  const { playSound } = useNarrative(), { say } = useNarrator();
  const changeStep = useCallback(() => { setStep(s => s + 1); playSound('paper'); }, [playSound]);
  useEffect(() => {
    const element = panel.current, former = document.activeElement;
    const background = [...element.parentElement.children].filter(n => n !== element), inert = background.map(n => n.inert);
    background.forEach(n => { n.inert = true; });
    const media = gsap.matchMedia();
    media.add('(prefers-reduced-motion: no-preference)', () => { gsap.fromTo(paper.current, { clipPath: 'inset(0 100% 0 0)', y: 15, opacity: 0 }, { clipPath: 'inset(0 0% 0 0)', y: 0, opacity: 1, duration: .75, delay: .24, ease: 'power2.out' }); });
    const timer = setTimeout(() => { continueButton.current?.focus(); say(levelId, 'complete', reward.narrator); playSound('reward'); }, 320);
    function trap(event) {
      if (event.key !== 'Tab') return;
      const controls = [...element.querySelectorAll('button:not(:disabled), a[href], video[controls], [tabindex]:not([tabindex="-1"])')], index = controls.indexOf(document.activeElement);
      if (!controls.length) return;
      event.preventDefault(); controls[(index + (event.shiftKey ? -1 : 1) + controls.length) % controls.length]?.focus();
    }
    function focus(event) { if (!element.contains(event.target)) (continueButton.current || element.querySelector('button:not(:disabled), video[controls]'))?.focus(); }
    document.addEventListener('keydown', trap); document.addEventListener('focusin', focus);
    return () => { clearTimeout(timer); media.revert(); document.removeEventListener('keydown', trap); document.removeEventListener('focusin', focus); background.forEach((n,i) => { n.inert = inert[i]; }); former?.focus?.(); };
  }, [levelId, reward, playSound, say]);
  const ready = useCallback(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    entrance.current?.kill();
    entrance.current = gsap.fromTo(paper.current?.querySelector('.story-dancer'), { opacity: 0, y: -15 }, { opacity: 1, y: 0, duration: .5, ease: 'bounce.out' });
  }, []);
  useEffect(() => () => entrance.current?.kill(), []);
  return <div ref={panel} className={`story-reward${showFilm ? ' story-reward-film' : ''}`} role="dialog" aria-modal="true" aria-label={showFilm ? `Fragmento ${fragment?.number || ''} de la película` : `Página recuperada: ${reward.name}`}>
    {showFilm && fragment ? <FilmFragment fragment={fragment} continueTo={continueTo} onNavigate={onContinue} /> : <>
    <div className="story-reward-caption"><span>{reward.title} · {reward.name}</span><span className="visually-hidden">{reward.phrase}</span></div>
    <div className="story-page-viewport" data-zoom={zoom}>
      <div ref={paper} className="story-page" style={{ '--page-ratio': page.width / page.height }}>
        {/* The story is embedded in the supplied illustration, never duplicated as visible HTML. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={page.image} alt={`Página narrativa ${page.number} del cuento, con ilustración y relato integrado. Usá Ampliar lectura para leerla a mayor tamaño.`} onError={() => setImageError(true)} draggable="false" />
        {!imageError && <StoryDancer page={page} paused={paused} step={step} onStep={changeStep} onReady={ready} />}
        {imageError && <p role="status">La ilustración no pudo cargar. Tu recompensa está guardada y podés continuar.</p>}
      </div>
    </div>
    <nav className="story-reward-controls" aria-label="Controles de la página narrativa">
      <button className="ink-action" onClick={() => { setZoom(z => !z); requestAnimationFrame(() => { const viewport = paper.current?.parentElement; if (viewport) { viewport.scrollLeft = zoom ? 0 : viewport.scrollWidth - viewport.clientWidth; viewport.scrollTop = 0; } }); }} aria-pressed={zoom}>{zoom ? 'Ver página completa' : 'Ampliar lectura'}</button>
      {page.rig !== 'static' && <><button className="ink-action" onClick={changeStep}>Otro paso · {page.character}</button><button className="ink-action" onClick={() => setPaused(p => !p)} aria-pressed={paused}>{paused ? 'Reanudar baile' : 'Pausar baile'}</button></>}
      <button ref={continueButton} className="paper-tag" onClick={() => { if (!used.current) { used.current = true; if (fragment) setShowFilm(true); else onContinue(continueTo); } }}>Continuar →</button>
    </nav>
    <p className="story-reward-note">{page.rig === 'static' ? `${page.character} acompaña esta página.` : 'Tocá al personaje o elegí «Otro paso». Con movimiento reducido, conserva su pose.'}</p>
    </>}
  </div>;
}
