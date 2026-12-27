import { HudLabel } from "@repo/design-system/components/hud/hud-label";
import type { Metadata } from "next";
import { requireStudio } from "@/lib/studio";
import { feedbackSource } from "@/lib/tips";
import { Header } from "../components/header";
import { FeedbackForm } from "./components/feedback-form";

export const metadata: Metadata = {
  title: "Tu opinión · Uphotox",
  description: "Cuéntanos qué te gusta de Uphotox y qué le falta.",
};

interface OpinionPageProperties {
  readonly searchParams: Promise<{ de?: string }>;
}

/** What a member thinks of Uphotox (platform_feedback, emailed to the team). */
const OpinionPage = async ({ searchParams }: OpinionPageProperties) => {
  await requireStudio();
  const source = feedbackSource((await searchParams).de);

  return (
    <>
      <Header page="Tu opinión" trail={[{ label: "Panel", href: "/" }]} />
      <div className="flex flex-1 flex-col gap-6 px-4 pt-4 pb-12 md:px-10">
        <div className="flex max-w-2xl flex-col gap-3">
          <HudLabel align="start">Un minuto</HudLabel>
          <h1 className="font-black font-mono text-3xl uppercase tracking-[-0.02em]">
            ¿Cómo vas con Uphotox?
          </h1>
          <p className="text-muted-foreground text-sm">
            Lo leo todo yo. Lo que nos cuentan los estudios es lo que decide qué
            mejoramos después. — Osvaldo, de Uphotox
          </p>
        </div>
        <FeedbackForm source={source} />
      </div>
    </>
  );
};

export default OpinionPage;
