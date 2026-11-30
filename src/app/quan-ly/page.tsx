import type { Metadata } from "next";
import { Suspense } from "react";
import { Brand } from "@/components/brand";
import { requireOperator } from "@/server/session";
import { SignOutButton } from "@/components/sign-out-button";
import { CreateTopicForm } from "./create-topic-form";
import { DeckTopicSelect } from "./deck-topic-select";

export const metadata: Metadata = {
  title: "Quản lý nội dung · Lutrish",
  robots: { index: false },
};

export default function OperatorPage() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Brand />
          <span className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
            Quản lý nội dung
          </span>
        </div>
        <SignOutButton />
      </header>
      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">Bộ từ của Lutrish</h1>
        <p className="text-muted-foreground">
          Các bộ từ dùng chung cho mọi người học.
        </p>
      </section>
      <Suspense fallback={<p className="text-muted-foreground">Đang tải…</p>}>
        <CuratedDeckTable />
      </Suspense>
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold tracking-tight">Chủ đề</h2>
        <p className="text-muted-foreground">
          Danh sách chủ đề dùng chung cho bộ từ và bài đọc.
        </p>
      </section>
      <Suspense fallback={<p className="text-muted-foreground">Đang tải…</p>}>
        <TopicList />
      </Suspense>
    </main>
  );
}

async function CuratedDeckTable() {
  const operator = await requireOperator();
  const [decks, topics] = await Promise.all([
    operator.listCuratedDecks(),
    operator.listTopics(),
  ]);

  if (decks.length === 0) {
    return <p className="text-muted-foreground">Chưa có bộ từ nào.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
      <table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-muted-foreground">
          <tr>
            <th scope="col" className="px-4 py-3 font-medium">
              Tiêu đề
            </th>
            <th scope="col" className="px-4 py-3 font-medium">
              Chủ đề
            </th>
            <th scope="col" className="px-4 py-3 text-right font-medium">
              Số từ
            </th>
          </tr>
        </thead>
        <tbody>
          {decks.map((deck) => (
            <tr key={deck.slug} className="border-t border-foreground/10">
              <td className="px-4 py-3">
                <div className="font-medium">{deck.title}</div>
                <div className="text-muted-foreground">{deck.description}</div>
              </td>
              <td className="px-4 py-3">
                <DeckTopicSelect
                  slug={deck.slug}
                  deckTitle={deck.title}
                  topicId={deck.topic?.id ?? null}
                  topics={topics}
                />
              </td>
              <td className="px-4 py-3 text-right tabular-nums">
                {deck.wordCount}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function TopicList() {
  const operator = await requireOperator();
  const topics = await operator.listTopics();

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-wrap gap-2">
        {topics.map((topic) => (
          <li
            key={topic.id}
            className="rounded-md bg-muted px-2.5 py-1 text-sm"
          >
            {topic.name}
          </li>
        ))}
      </ul>
      <CreateTopicForm />
    </div>
  );
}
