import type { Metadata } from "next";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/loading";
import { requireLearner } from "@/server/session";
import { AccentSetting } from "./accent-setting";

export const metadata: Metadata = { title: "Cài đặt · Lutrish" };

/** The Learner's own settings. */
export default function SettingsPage() {
  return (
    <div className="flex w-full max-w-2xl flex-col gap-8">
      <h1 className="text-2xl font-semibold tracking-tight">Cài đặt</h1>
      <Suspense fallback={<PageSkeleton />}>
        <Settings />
      </Suspense>
    </div>
  );
}

async function Settings() {
  const { learner } = await requireLearner();
  return (
    <section
      aria-labelledby="giong-doc"
      className="flex flex-col gap-4 rounded-2xl bg-card p-5 ring-1 ring-foreground/10 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex flex-col gap-1">
        <h2 id="giong-doc" className="font-medium">
          Giọng đọc
        </h2>
        <p className="text-sm text-muted-foreground">
          Phiên âm và âm thanh trên thẻ từ khi học và ôn tập.
        </p>
      </div>
      <AccentSetting accent={learner.accent} />
    </section>
  );
}
