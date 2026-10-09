"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { chapters } from "@/data/chapters";
import { useProgress } from "@/hooks/useProgress";
import AuthPanel from "@/components/AuthPanel";
import ThreeArtifact from "@/components/ThreeArtifact";
import BookScene from "@/components/BookScene";

const navigation = [["/", "Portada", "portada"], ["/prologo", "Prólogo", "prologo"], ["/mapa", "Mapa", "mapa"], ["/coleccion", "Colección", "coleccion"], ["/final", "Final", "final"]];

export default function Experience({ initialChapterId = null, view = "portada" }) {
  const router = useRouter();
  const [flash, setFlash] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [resetError, setResetError] = useState("");
  const [resetting, setResetting] = useState(false);
  const [bookOpened, setBookOpened] = useState(false);
  const { authError, authLoading, authUser, continueAsGuest, discovered, discover, firebaseConfigured, ready, reset, signInWithGoogle, submitEmail, syncState } = useProgress();
  const chapter = chapters.find((item) => item.id === initialChapterId);
  const currentView = chapter ? "chapter" : view;
  const discoveredCount = chapters.filter((item) => discovered.has(item.clueId)).length;
  const complete = discoveredCount === chapters.length;
  const isDiscovered = chapter ? discovered.has(chapter.clueId) : false;

  useEffect(() => {
    if (!flash) return;
    const timeout = window.setTimeout(() => setFlash(false), 650);
    return () => window.clearTimeout(timeout);
  }, [flash]);

  function handleDiscover() {
    if (!chapter || isDiscovered) return;
    discover(chapter.clueId);
    setFlash(true);
  }

  async function handleReset() {
    setResetting(true);
    setResetError("");
    try {
      await reset();
      router.push("/mapa");
    } catch {
      setResetError("Las páginas se reiniciaron en este dispositivo, pero el guardado remoto no pudo actualizarse. Intentá nuevamente cuando vuelva la conexión.");
    } finally {
      setResetting(false);
    }
  }

  if (!ready) return <main className="loading" role="status">Abriendo el Libro de los Cuentos…</main>;

  return (
    <div className={`experience ${flash ? "is-flashing" : ""}`}>
      <header className="topbar">
        <Link className="brand" href="/" aria-label="Shrek: Las páginas perdidas, portada">Shrek<span>Las páginas perdidas</span></Link>
        <nav className="main-nav" aria-label="Recorrido del libro">
          {navigation.map(([href, label, destination]) => <Link key={href} href={href} aria-current={currentView === destination ? "page" : undefined}>{label}{destination === "final" && !complete ? " · Bloqueado" : ""}</Link>)}
        </nav>
        <div className="status"><span>{discoveredCount}/{chapters.length} páginas</span><span>{syncState === "cloud" ? "Guardado en la nube" : "Guardado local"}</span>{firebaseConfigured && <button className="auth-trigger" onClick={() => setAuthOpen(true)}>{authUser?.isAnonymous ? "Viajero invitado" : authUser?.displayName || authUser?.email || "Identificarse"}</button>}</div>
      </header>
      <main className="page-content">
        {currentView === "portada" && <section className="intro book-intro">
          <div className="book-intro-copy">
            <p className="kicker">Un cuento fuera de sus márgenes</p>
            <h1>Shrek<span>Las páginas perdidas</span></h1>
            <p className="intro-copy">El Libro de los Cuentos del reino perdió tres páginas y la persona usuaria debe recuperarlas mediante un mapa encantado para restaurar o reescribir el final del relato.</p>
            <p className="microcopy">Tres lugares. Tres páginas. Un final por encontrar.</p>
            <Link className="text-link" href="/mapa">Ya conozco la historia · Ir al mapa</Link>
          </div>
          <div className="book-intro-piece">
            <BookScene onOpened={setBookOpened} />
            <button className="button book-continue" disabled={!bookOpened} onClick={() => router.push("/prologo")}>Entrar al prólogo</button>
          </div>
        </section>}
        {currentView === "prologo" && <section className="paper story-page">
          <p className="kicker">Prólogo · El libro roto</p><h1>Érase una vez un final que desapareció.</h1>
          <p>El Libro de los Cuentos mantenía unidos los relatos del reino. Una noche, tres páginas se desprendieron de su encuadernación. Desde entonces, los caminos se confunden y ninguna historia logra llegar a su última palabra.</p>
          <p>Un mapa encantado conserva sus rastros: el pantano, Duloc y el castillo. En cada destino, un objeto guarda una página perdida. Tu tarea es encontrarlo y reunir sus palabras.</p>
          <ol className="journey-steps"><li>Elegí un destino en el mapa.</li><li>Inspeccioná su vestigio y recuperá una página.</li><li>Consultá tu colección. Las tres páginas abrirán el cierre del relato.</li></ol>
          <p>¿Restaurar lo que estaba escrito o imaginar un cuento donde cada criatura elija su lugar? Esa pregunta te acompañará hasta el final.</p><Link className="button" href="/mapa">Desplegar el mapa →</Link>
        </section>}
        {currentView === "mapa" && <section className="realm-page">
          <div className="page-heading"><p className="kicker">Cartografía de los cuentos</p><h1>El mapa encantado</h1><p>Seguí los rastros en el orden que prefieras. Cada destino guarda una página.</p></div>
          <div className="realm-map paper"><span className="compass" aria-hidden="true">N<br />✦</span><div className="destination-grid">{chapters.map((item) => <Link className={`destination destination-${item.id}`} key={item.id} href={`/archivo/${item.id}`}><span className="destination-mark" aria-hidden="true">{item.number}</span><span className="kicker">Destino {item.number}</span><h2>{item.label}</h2><p>{item.eyebrow.split(" · ")[1]}</p><span className="destination-state">{discovered.has(item.clueId) ? "◆ Página recuperada" : "◇ Explorar destino"}</span></Link>)}</div><p className="map-note">Del barro a las torres, ningún camino cuenta toda la historia.</p></div>
          <Link className="text-link" href="/coleccion">Ver las páginas reunidas →</Link>
        </section>}
        {currentView === "chapter" && <section className="chapter-layout" style={{ "--signal": chapter.color }}>
          <nav className="chapter-nav" aria-label="Destinos del reino"><Link className="back-link" href="/mapa">← Volver al mapa</Link>{chapters.map((item) => <Link key={item.id} href={`/archivo/${item.id}`} aria-current={item.id === chapter.id ? "page" : undefined}><b>{item.number}</b><span>{item.label}</span><i aria-label={discovered.has(item.clueId) ? "Página recuperada" : "Página pendiente"}>{discovered.has(item.clueId) ? "◆" : "◇"}</i></Link>)}</nav>
          <div className="narrative paper"><p className="kicker">{chapter.eyebrow}</p><h1>{chapter.title}</h1><p className="chapter-copy">{chapter.copy}</p><div className={`clue-card ${isDiscovered ? "found" : ""}`} aria-live="polite"><small>{isDiscovered ? "Página recuperada" : "Página por recuperar"}</small><strong>{chapter.clueLabel}</strong></div>{isDiscovered && <Link className="text-link" href="/coleccion">Ver la página en la colección →</Link>}</div>
          <div className="artifact-panel"><ThreeArtifact key={chapter.id} chapter={chapter} discovered={isDiscovered} onDiscover={handleDiscover} /><div className="artifact-caption"><span>Vestigio de {chapter.label}</span><p>{isDiscovered ? "Sus palabras vuelven al libro." : chapter.instruction}</p>{!isDiscovered && <button onClick={handleDiscover}>Recuperar página</button>}</div></div>
        </section>}
        {currentView === "coleccion" && <section className="realm-page">
          <div className="page-heading"><p className="kicker">Inventario del viaje</p><h1>Las páginas recuperadas</h1><p>{discoveredCount} de {chapters.length} páginas han vuelto al Libro de los Cuentos.</p></div>
          <div className="collection-grid">{chapters.map((item) => {
            const found = discovered.has(item.clueId);
            return <article className={`paper collection-card ${found ? "found" : "pending"}`} key={item.id}><p className="kicker">Página {item.number} · {item.label}</p><span className="collection-mark" aria-hidden="true">{found ? "◆" : "◇"}</span><h2>{item.clueLabel}</h2><p>{found ? item.title : "Esta página todavía espera en su destino."}</p><span className="badge">{found ? "Recuperada" : "Pendiente"}</span><Link className="text-link" href={`/archivo/${item.id}`}>{found ? "Volver al lugar" : "Buscar la página"} →</Link></article>;
          })}</div><div className="page-actions"><Link className="button" href={complete ? "/final" : "/mapa"}>{complete ? "Leer el cierre del relato" : "Seguir explorando"} →</Link><button className="reset-progress" onClick={handleReset} disabled={resetting}>{resetting ? "Reiniciando…" : "Reiniciar el recorrido"}</button></div>{resetError && <p className="error-message" role="alert">{resetError}</p>}
        </section>}
        {currentView === "final" && <section className="paper story-page ending" aria-labelledby="ending-title">
          <p className="kicker">{complete ? "Epílogo · El libro reunido" : "El último capítulo está sellado"}</p><h1 id="ending-title">{complete ? "Ningún cuento tiene una sola voz." : "Todavía faltan palabras."}</h1>
          {complete ? <><p>La cebolla encantada, el pergamino real y el fragmento del espejo mágico han devuelto las tres páginas al libro. El reino vuelve a tener una historia completa.</p><p>Entre sus líneas queda una posibilidad: restaurar el final conocido o imaginar otro donde la apariencia, los decretos y los reflejos no decidan quién merece ser protagonista.</p><blockquote>Y quienes habían vivido al margen encontraron espacio para contar su propia historia.</blockquote><p className="microcopy">El libro queda abierto a un nuevo relato.</p><Link className="button" href="/coleccion">Volver a las páginas →</Link></> : <><p>El Libro de los Cuentos necesita sus tres páginas para revelar el cierre. Recuperaste {discoveredCount} de {chapters.length}.</p><ul className="missing-pages">{chapters.filter((item) => !discovered.has(item.clueId)).map((item) => <li key={item.id}><Link href={`/archivo/${item.id}`}>{item.clueLabel} · {item.label} →</Link></li>)}</ul><Link className="button" href="/mapa">Regresar al mapa →</Link></>}
        </section>}
      </main>
      <footer className="footer-bar"><span>UMAI · Programación III · Experiencia transmedia académica</span><span>Inspirada en Shrek · DreamWorks Animation. Relato y gráficos propios; sin recursos extraídos de la película.</span></footer>
      {authOpen && <AuthPanel authError={authError} authLoading={authLoading} onClose={() => setAuthOpen(false)} onContinueAsGuest={continueAsGuest} onGoogle={signInWithGoogle} onSubmitEmail={submitEmail} user={authUser} />}
    </div>
  );
}
