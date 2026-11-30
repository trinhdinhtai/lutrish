import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Brand } from "@/components/brand";
import { buttonVariants } from "@/components/ui/button";
import { requireLearner } from "@/server/session";
import { SignOutButton } from "./sign-out-button";

export const metadata: Metadata = { title: "Học · Lutrish" };

export default function LearnPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between">
        <Brand />
        <SignOutButton />
      </header>
      <Suspense fallback={<p className="text-muted-foreground">Đang tải…</p>}>
        <Greeting />
      </Suspense>
    </main>
  );
}

async function Greeting() {
  const { user, learner } = await requireLearner();
  return (
    <section className="flex flex-col items-start gap-4">
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          {/* Magic link sign-ups have no name. */}
          {user.name ? `Xin chào, ${user.name}` : "Xin chào"}
        </h1>
        <p className="text-muted-foreground">
          Mỗi ngày bạn sẽ học tối đa {learner.newWordLimit} từ mới. Phần ôn tập
          hằng ngày sắp có.
        </p>
      </div>
      <Link href="/learn/decks" className={buttonVariants()}>
        Xem các bộ từ
      </Link>
    </section>
  );
}
