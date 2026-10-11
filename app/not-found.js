import Link from "next/link";

export default function NotFound() {
  return <main className="experience"><section className="sealed-leaf"><span className="ornament" aria-hidden="true">❧</span><span className="folio">Al margen del cuento</span><h1>Esta página nunca fue escrita.</h1><p>El mapa conoce los caminos que aún tienen tinta.</p><Link className="ink-action" href="/mapa">Regresar al mapa →</Link></section></main>;
}
