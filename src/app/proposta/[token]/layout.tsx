import type { Metadata } from "next";

// Link público da proposta: não indexar e não vazar o token via Referer.
export const metadata: Metadata = {
  title: "Sua proposta - Praiastur",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function PropostaPublicaLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
