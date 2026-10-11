"use client";

import Link from "next/link";

export default function ErrorPage({ reset }) {
  return <main className="experience"><section className="sealed-leaf" role="alert"><span className="wax-seal" aria-hidden="true">×</span><h1>La tinta se ha derramado.</h1><p>Esta página no pudo leerse. Tus páginas recuperadas siguen guardadas.</p><button className="paper-tag" onClick={reset}>Volver a leer la página</button><Link className="ink-action" href="/mapa">Regresar al mapa →</Link></section></main>;
}
