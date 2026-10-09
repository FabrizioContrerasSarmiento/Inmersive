import "./globals.css";

export const metadata = {
  title: { default: "Shrek: Las páginas perdidas", template: "%s | Shrek: Las páginas perdidas" },
  description: "Recorré un mapa encantado y recuperá tres páginas del Libro de los Cuentos. Una experiencia transmedia académica inspirada en Shrek.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
