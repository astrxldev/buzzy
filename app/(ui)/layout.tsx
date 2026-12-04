import { Anuphan } from "next/font/google";
import { ViewTransition } from "react";
import { Toaster } from "sonner";
import { PublicShell } from "@/components/public-shell";
import Providers, { VersionCheck } from "../client";
import { Navbar } from "./navbar";

const anuphan = Anuphan({
  variable: "--font-anuphan",
  subsets: ["latin", "thai"],
});

export default async function UiLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <Providers>
        <PublicShell>
          <ViewTransition>{children}</ViewTransition>
        </PublicShell>
        <VersionCheck />
        <Navbar />
      </Providers>
      <Toaster
        theme="dark"
        richColors
        closeButton
        toastOptions={{ className: anuphan.className }}
      />
    </>
  );
}
