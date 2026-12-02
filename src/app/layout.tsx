import type { Metadata } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";
import "./globals.css";

const shipporiMincho = localFont({
  src: [
    { path: "./fonts/ShipporiMincho-Medium.ttf", weight: "500" },
    { path: "./fonts/ShipporiMincho-SemiBold.ttf", weight: "600" },
    { path: "./fonts/ShipporiMincho-Bold.ttf", weight: "700" },
    { path: "./fonts/ShipporiMincho-ExtraBold.ttf", weight: "800" },
  ],
  variable: "--font-serif-jp",
  display: "swap",
});

const plusJakarta = localFont({
  src: [
    { path: "./fonts/PlusJakartaSans-Regular.ttf", weight: "400" },
    { path: "./fonts/PlusJakartaSans-Medium.ttf", weight: "500" },
    { path: "./fonts/PlusJakartaSans-SemiBold.ttf", weight: "600" },
    { path: "./fonts/PlusJakartaSans-Bold.ttf", weight: "700" },
  ],
  variable: "--font-sans",
  display: "swap",
});

const jetbrainsMono = localFont({
  src: [
    { path: "./fonts/JetBrainsMono-Regular.ttf", weight: "400" },
    { path: "./fonts/JetBrainsMono-Medium.ttf", weight: "500" },
    { path: "./fonts/JetBrainsMono-SemiBold.ttf", weight: "600" },
  ],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title:
    "HAI SUSHI — Commande de Sushi en Ligne & Livraison à Domicile à Alger",
  description:
    "HAI SUSHI Alger : créations sushis, california rolls, makis, nigiris, sashimis et boxes signatures préparés à la minute. Commande exclusivement en ligne et livraison à domicile dans toute la wilaya d’Alger.",
  keywords: [
    "Hai Sushi",
    "Sushi Alger",
    "Livraison sushi Alger",
    "Sushi en ligne Algérie",
    "California rolls Alger",
    "Maki sashimi Alger",
  ],
  openGraph: {
    title: "HAI SUSHI — Livraison de Sushi à Domicile à Alger",
    description:
      "Commande exclusivement en ligne. Livraison à domicile dans toute la wilaya d’Alger.",
    locale: "fr_DZ",
    type: "website",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="fr"
      className={`${shipporiMincho.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="bg-[#F2F2F0] text-[#202020] antialiased selection:bg-[#D92826] selection:text-white">
        {children}
      </body>
    </html>
  );
}
