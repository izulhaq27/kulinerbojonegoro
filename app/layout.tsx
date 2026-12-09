import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "Kuliner Bojonegoro — Sistem Rekomendasi CBF & Cosine Similarity",
  description:
    "Sistem rekomendasi tempat kuliner di Kabupaten Bojonegoro berdasarkan kategori menu, harga, dan rating Google Maps.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" className="scroll-smooth">
      <body className={`${jakarta.className} bg-white text-[#111111] antialiased`}>
        {children}
      </body>
    </html>
  );
}