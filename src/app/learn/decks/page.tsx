import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft, Pause, Play } from "lucide-react";
import { Brand } from "@/components/brand";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { SignOutButton } from "@/components/sign-out-button";
import type { EnrollmentSummary } from "@/core";
import {
  enrollAction,
  pauseEnrollmentAction,
  resumeEnrollmentAction,
} from "./actions";

export const metadata: Metadata = { title: "Bộ từ của Lutrish · Lutrish" };

export default function DecksPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between">
        <Brand />
        <SignOutButton />
      </header>
      <section className="flex flex-col gap-2">
        <Link
          href="/learn"
          className={buttonVariants({
            variant: "ghost",
            size: "sm",
            className: "-ml-2 self-start",
          })}
        >
          <ArrowLeft />
          Trang học
        </Link>
        <h1 className="text-2xl font-semibold tracking-tight">Bộ từ của Lutrish</h1>
        <p className="text-muted-foreground">
          Các bộ từ theo chủ đề công việc do Lutrish biên soạn.
        </p>
      </section>
      <Suspense fallback={<p className="text-muted-foreground">Đang tải…</p>}>
        <DeckList />
      </Suspense>
    </main>
  );
}

async function DeckList() {
  const { learner } = await requireLearner();
  const [decks, enrollments] = await Promise.all([
    core.listCuratedDecks(),
    core.enrollmentsOf(learner.id),
  ]);
  const enrollmentOf = new Map(enrollments.map((e) => [e.deckSlug, e]));

  if (decks.length === 0) {
    return <p className="text-muted-foreground">Chưa có bộ từ nào.</p>;
  }

  return (
    <ul className="flex flex-col gap-3">
      {decks.map((deck) => (
        <li key={deck.slug}>
          <Card>
            <CardHeader>
              <CardTitle>{deck.title}</CardTitle>
              <CardDescription>{deck.description}</CardDescription>
              <CardAction className="text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                {deck.wordCount} từ
              </CardAction>
            </CardHeader>
            <CardFooter className="justify-end">
              <DeckEnrollment
                slug={deck.slug}
                enrollment={enrollmentOf.get(deck.slug)}
              />
            </CardFooter>
          </Card>
        </li>
      ))}
    </ul>
  );
}

/** Whether the Learner studies a Deck, how far they got, and the action to change it. */
function DeckEnrollment({
  slug,
  enrollment,
}: {
  slug: string;
  enrollment: EnrollmentSummary | undefined;
}) {
  if (!enrollment) {
    return (
      <form action={enrollAction}>
        <input type="hidden" name="slug" value={slug} />
        <Button type="submit">Học bộ này</Button>
      </form>
    );
  }

  const { paused, introducedWordCount, wordCount } = enrollment;
  const percent = wordCount === 0 ? 0 : (introducedWordCount / wordCount) * 100;
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <div className="flex min-w-40 flex-1 flex-col gap-1.5">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span
            className={
              paused ? "font-medium text-muted-foreground" : "font-medium text-primary"
            }
          >
            {paused ? "Đang tạm dừng" : "Đang học"}
          </span>
          <span className="text-muted-foreground tabular-nums">
            {introducedWordCount}/{wordCount} từ
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Số từ đã đưa vào học"
          aria-valuemin={0}
          aria-valuemax={wordCount}
          aria-valuenow={introducedWordCount}
          className="h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <div
            className={paused ? "h-full bg-muted-foreground/50" : "h-full bg-primary"}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
      <form action={paused ? resumeEnrollmentAction : pauseEnrollmentAction}>
        <input type="hidden" name="slug" value={slug} />
        <Button type="submit" variant="outline">
          {paused ? <Play /> : <Pause />}
          {paused ? "Tiếp tục" : "Tạm dừng"}
        </Button>
      </form>
    </div>
  );
}
