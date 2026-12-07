import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { CircleCheck, GraduationCap, Repeat } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import type { Accent, WordListWord } from "@/core";
import { requireLearner } from "@/server/session";
import {
  partOfSpeechLabel,
  SAVED_LIST_SLUG,
  wordListLearnPath,
  wordListPath,
  wordListPracticePath,
} from "@/app/tu-vung-labels";
import { LearnModeDialog } from "@/components/learn-mode-dialog";
import { wordListOf } from "@/app/tu-vung/word-list-of";
import { RemoveWordButton, WordListMenu } from "@/app/tu-vung/word-list-controls";
import { AddPersonalWordButton, PersonalWordMenu } from "@/app/tu-vung/personal-word-controls";
import { Ipa } from "@/app/ipa";
import { WordAudioButton } from "@/components/word-audio-button";
import { WordsSkeleton } from "@/components/loading";

type Props = PageProps<"/tu-vung/cua-toi/[danh-sach]">;

export const metadata: Metadata = { title: "Danh sách từ · Lutrish" };

/** One of the Learner's Word Lists and its Words, newest saved first. */
export default function WordListPage({ params }: Props) {
  return (
    <div className="flex w-full max-w-3xl flex-col gap-6">
      <Suspense fallback={<WordsSkeleton />}>
        <WordListWords params={params} />
      </Suspense>
    </div>
  );
}

async function WordListWords({ params }: { params: Props["params"] }) {
  const { learner } = await requireLearner();
  const segment = (await params)["danh-sach"];
  const list = await wordListOf(learner.id, segment);
  if (!list) notFound();
  // Đã lưu has one address, /tu-vung/cua-toi/da-luu, not its id as well.
  if (list.saved && segment !== SAVED_LIST_SLUG) redirect(wordListPath(list));
  const learned = list.words.filter((w) => w.learned).length;

  return (
    <>
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight break-words text-balance">
            {list.name}
          </h1>
          <p className="text-muted-foreground">
            <span className="tabular-nums">{list.words.length}</span> từ ·{" "}
            <span className="tabular-nums">{learned}</span> đã học
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <AddPersonalWordButton listId={list.id} />
          {!list.saved && <WordListMenu list={list} />}
        </div>
      </header>

      {list.words.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {learned < list.words.length && (
            <LearnModeDialog
              topicName={list.name}
              href={wordListLearnPath(list)}
              description="Chọn kiểu học từ mới cho danh sách này."
              className={buttonVariants({ size: "lg" })}
            >
              <GraduationCap aria-hidden />
              Học từ mới
            </LearnModeDialog>
          )}
          {learned > 0 && (
            <LearnModeDialog
              topicName={list.name}
              href={wordListPracticePath(list)}
              practice
              description="Luyện các từ đã học trong danh sách để nhớ chắc hơn; lịch ôn tập không đổi."
              className={buttonVariants({ size: "lg", variant: "outline" })}
            >
              <Repeat aria-hidden />
              Luyện lại
            </LearnModeDialog>
          )}
        </div>
      )}

      {list.words.length === 0 ? (
        <p className="text-muted-foreground">
          Danh sách chưa có từ nào. Mở một bộ từ và bấm biểu tượng dấu trang
          cạnh một từ để lưu vào đây, hoặc bấm “Thêm từ” để tự thêm từ thư
          viện chưa có.
        </p>
      ) : (
        <ol className="flex flex-col divide-y rounded-2xl bg-card ring-1 ring-foreground/10">
          {list.words.map((word) => (
            <WordRow key={word.id} listId={list.id} word={word} accent={learner.accent} />
          ))}
        </ol>
      )}
    </>
  );
}

function WordRow({
  listId,
  word,
  accent,
}: {
  listId: string;
  word: WordListWord;
  accent: Accent;
}) {
  return (
    <li className="flex items-start gap-3 py-4 pr-3 pl-5">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span lang="en" className="font-medium break-words">
            {word.term}
          </span>
          <span className="text-sm text-muted-foreground italic">
            {partOfSpeechLabel(word.partOfSpeech)}
          </span>
          {word.personal && (
            <Badge variant="secondary" className="self-center">
              Tự thêm
            </Badge>
          )}
        </p>
        <div className="-my-1 flex items-center gap-1 text-sm text-muted-foreground">
          <Ipa word={word} accent={accent} />
          <WordAudioButton word={word} accent={accent} />
        </div>
        <p>{word.meaning}</p>
      </div>
      {word.learned ? (
        <Badge variant="outline" className="mt-0.5 shrink-0 text-primary">
          <CircleCheck aria-hidden />
          Đã học
        </Badge>
      ) : (
        <Badge variant="outline" className="mt-0.5 shrink-0">
          Chưa học
        </Badge>
      )}
      <RemoveWordButton listId={listId} word={word} />
      {word.personal && <PersonalWordMenu word={word} />}
    </li>
  );
}
