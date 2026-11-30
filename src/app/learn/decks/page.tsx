import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { Brand } from "@/components/brand";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";
import { SignOutButton } from "../sign-out-button";

export const metadata: Metadata = { title: "Bộ từ · Lutrish" };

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
        <h1 className="text-2xl font-semibold tracking-tight">Bộ từ</h1>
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
  await requireLearner();
  const decks = await core.listCuratedDecks();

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
          </Card>
        </li>
      ))}
    </ul>
  );
}
