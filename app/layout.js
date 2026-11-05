import "./globals.css";
import { Uncial_Antiqua, IM_Fell_English, Marcellus_SC } from "next/font/google";
import NarratorManager from "@/components/NarratorManager";
import NarrativeRuntime from "@/components/NarrativeRuntime";
import AuthProvider from "@/components/AuthProvider";
import { ProgressProvider } from "@/hooks/useProgress";

const uncial = Uncial_Antiqua({ weight: "400", subsets: ["latin"], variable: "--font-uncial", display: "swap" });
const fell = IM_Fell_English({ weight: "400", style: ["normal", "italic"], subsets: ["latin"], variable: "--font-fell", display: "swap" });
const marcellus = Marcellus_SC({ weight: "400", subsets: ["latin"], variable: "--font-marcellus", display: "swap" });

export const metadata = {
  title: { default: "Shrek: Las páginas perdidas", template: "%s | Shrek: Las páginas perdidas" },
  description: "Recorré un mapa encantado y recuperá tres páginas del Libro de los Cuentos. Una experiencia transmedia académica inspirada en Shrek.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="es" className={`${uncial.variable} ${fell.variable} ${marcellus.variable}`}>
      <body><AuthProvider><ProgressProvider><NarrativeRuntime><NarratorManager>{children}</NarratorManager></NarrativeRuntime></ProgressProvider></AuthProvider></body>
    </html>
  );
}
