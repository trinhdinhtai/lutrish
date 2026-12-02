"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { CircleCheck, CircleX, PartyPopper, TriangleAlert, X } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { LibraryWord } from "@/core";
import {
  answer,
  currentStep,
  LESSON_SIZE,
  lessonResults,
  meaningChoices,
  startLesson,
  type Lesson,
  type Step,
} from "@/lib/lesson";
import { partOfSpeechLabel } from "@/app/tu-vung-labels";
import { finishLessonAction, markWordKnownAction, skipWordAction } from "./actions";

const ROUND_NAMES = { choice: "Trắc nghiệm nghĩa", flip: "Lật thẻ" } as const;

/**
 * A Learn Session: the Learner sorts the Deck's Words into Học, Biết rồi
 * and Bỏ qua; once LESSON_SIZE Words are picked for Học, a Nạp nhanh
 * lesson on them starts, and its end makes them Cards.
 */
export function LearnSessionView({
  deckName,
  deckHref,
  words,
  pool,
  newWordsLeftToday,
  overloaded,
}: {
  deckName: string;
  deckHref: string;
  /** The Words still to sort, in Deck order. */
  words: LibraryWord[];
  /** Every Word of the Deck, for the wrong meanings in Trắc nghiệm. */
  pool: LibraryWord[];
  newWordsLeftToday: number;
  /** Whether so many Cards are due that the Learner should review first. */
  overloaded: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<LibraryWord[]>([]);
  const [leftToday, setLeftToday] = useState(newWordsLeftToday);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  /** Answers given so far, so each question gets fresh state. */
  const [answers, setAnswers] = useState(0);
  const [learned, setLearned] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const word = index < words.length ? words[index] : undefined;
  const canPick = picked.length < leftToday;

  function start(lessonWords: LibraryWord[]) {
    setLesson(startLesson(lessonWords.map((w) => w.id)));
  }

  function pick() {
    if (!word || !canPick) return;
    const next = [...picked, word];
    setIndex(index + 1);
    if (next.length >= LESSON_SIZE) start(next);
    else setPicked(next);
  }

  /** Saves the Learner's Bỏ qua or Biết rồi for the Word, then moves on. */
  function saveChoice(action: (wordId: string) => Promise<void>) {
    if (!word || pending) return;
    setError(null);
    startTransition(async () => {
      try {
        await action(word.id);
        setIndex((i) => i + 1);
      } catch {
        setError("Chưa lưu được lựa chọn của bạn. Hãy thử lại.");
      }
    });
  }

  /** Saves a finished lesson, making its Words the Learner's Cards. */
  function save(finished: Lesson) {
    const results = lessonResults(finished);
    setError(null);
    startTransition(async () => {
      try {
        const outcome = await finishLessonAction(results);
        setLesson(null);
        setPicked([]);
        if (outcome.ok) {
          setLeftToday((l) => l - results.length);
          setLearned(results.length);
        } else {
          setLeftToday(0);
          setError(outcome.error);
        }
      } catch {
        setError("Chưa lưu được bài học. Hãy thử lại.");
      }
    });
  }

  function onAnswer(correct: boolean) {
    if (!lesson) return;
    const next = answer(lesson, correct);
    setLesson(next);
    setAnswers((n) => n + 1);
    if (!currentStep(next)) save(next);
  }

  const header = (
    <header className="flex items-center justify-between gap-4">
      <Link
        href={deckHref}
        aria-label="Thoát học từ mới"
        className={buttonVariants({ variant: "ghost", size: "icon-lg", className: "-ml-2" })}
      >
        <X />
      </Link>
      <p className="truncate text-sm text-muted-foreground">Học từ mới · {deckName}</p>
    </header>
  );

  const errorAlert = error && (
    <Alert variant="destructive">
      <TriangleAlert aria-hidden />
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  );

  if (lesson) {
    const step = currentStep(lesson);
    return (
      <>
        {header}
        {errorAlert}
        {step ? (
          <LessonStep
            key={answers}
            step={step}
            words={pool}
            pending={pending}
            onAnswer={onAnswer}
          />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-4">
            <p className="text-muted-foreground">Đang lưu bài học…</p>
            {error && (
              <Button onClick={() => save(lesson)} disabled={pending}>
                Thử lại
              </Button>
            )}
          </div>
        )}
      </>
    );
  }

  if (learned !== null) {
    const canLearnMore = index < words.length && leftToday > 0;
    return (
      <>
        {header}
        <section className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <PartyPopper className="size-12 text-primary" aria-hidden />
          <h1 className="text-2xl font-semibold tracking-tight">Xong một bài!</h1>
          <p className="max-w-xs text-muted-foreground">
            {learned} từ mới đã vào lịch ôn tập của bạn.
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {canLearnMore && (
              <Button size="lg" className="h-11 px-6" onClick={() => setLearned(null)}>
                Học tiếp
              </Button>
            )}
            <Link
              href={deckHref}
              className={buttonVariants({
                variant: canLearnMore ? "outline" : "default",
                size: "lg",
                className: "h-11 px-6",
              })}
            >
              Về bộ từ
            </Link>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      {header}
      {overloaded && (
        <Alert>
          <TriangleAlert aria-hidden />
          <AlertTitle>Bạn đang có nhiều thẻ đến hạn</AlertTitle>
          <AlertDescription>
            Hãy ôn bớt trước khi nạp thêm để khỏi quá tải. <Link href="/hoc/on-tap">Ôn tập ngay</Link>
          </AlertDescription>
        </Alert>
      )}
      {errorAlert}

      {word ? (
        <div className="flex flex-1 flex-col gap-4">
          <p className="text-sm text-muted-foreground tabular-nums">
            Đã chọn học {picked.length}/{LESSON_SIZE} từ · Còn {words.length - index} từ chưa phân loại
          </p>
          <section
            aria-live="polite"
            className="flex flex-1 flex-col items-center justify-center gap-6 rounded-2xl bg-card px-5 py-8 text-center ring-1 ring-foreground/10"
          >
            <WordFace word={word} />
            <WordBack word={word} />
          </section>
          {!canPick && (
            <p className="text-sm text-muted-foreground">
              Hôm nay bạn đã chọn đủ số từ mới tối đa. Bạn vẫn có thể chọn Biết rồi hoặc Bỏ qua.
            </p>
          )}
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Phân loại từ">
            <Button
              variant="secondary"
              className="h-14 text-base"
              disabled={pending}
              onClick={() => saveChoice(skipWordAction)}
            >
              Bỏ qua
            </Button>
            <Button
              variant="secondary"
              className="h-14 text-base"
              disabled={pending}
              onClick={() => saveChoice(markWordKnownAction)}
            >
              Biết rồi
            </Button>
            <Button className="h-14 text-base" disabled={pending || !canPick} onClick={pick}>
              Học
            </Button>
          </div>
          {/* Past today's limit, the Words picked so far make the lesson. */}
          {!canPick && picked.length > 0 && (
            <Button variant="outline" disabled={pending} onClick={() => start(picked)}>
              Vào bài ngay với {picked.length} từ
            </Button>
          )}
        </div>
      ) : picked.length > 0 ? (
        <section className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <p className="max-w-xs text-muted-foreground">
            Bạn đã phân loại hết từ của bộ này.
          </p>
          <Button size="lg" className="h-11 px-6" onClick={() => start(picked)}>
            Vào bài với {picked.length} từ
          </Button>
        </section>
      ) : (
        <section className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <CircleCheck className="size-12 text-primary" aria-hidden />
          <p className="max-w-xs text-muted-foreground">
            Không còn từ nào trong bộ này để học mới.
          </p>
          <Link href={deckHref} className={buttonVariants({ size: "lg", className: "h-11 px-6" })}>
            Về bộ từ
          </Link>
        </section>
      )}
    </>
  );
}

/** The Word as the front of its Card shows it. */
function WordFace({ word }: { word: LibraryWord }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <h1 lang="en" className="text-4xl font-semibold tracking-tight break-words">
        {word.term}
      </h1>
      <p className="text-muted-foreground">
        Anh <span lang="en">{word.ipaUk}</span>
        <span aria-hidden> · </span>
        Mỹ <span lang="en">{word.ipaUs}</span>
        <span aria-hidden> · </span>
        <span className="italic">{partOfSpeechLabel(word.partOfSpeech)}</span>
      </p>
    </div>
  );
}

/** The meaning and example of the Word, as the back of its Card shows them. */
function WordBack({ word }: { word: LibraryWord }) {
  return (
    <div className="flex flex-col items-center gap-4">
      <p className="text-2xl font-medium">{word.meaning}</p>
      <div className="flex flex-col gap-1 border-t pt-4">
        <p lang="en">{word.example}</p>
        <p className="text-muted-foreground">{word.exampleTranslation}</p>
      </div>
    </div>
  );
}

function LessonStep({
  step,
  words,
  pending,
  onAnswer,
}: {
  step: Step;
  words: LibraryWord[];
  pending: boolean;
  onAnswer: (correct: boolean) => void;
}) {
  const word = words.find((w) => w.id === step.wordId)!;
  return (
    <div className="flex flex-1 flex-col gap-4">
      <p className="text-sm text-muted-foreground tabular-nums">
        Vòng {step.roundIndex + 1}/{step.roundCount} · {ROUND_NAMES[step.round]} · {step.done}/
        {step.total}
      </p>
      {step.round === "choice" ? (
        <ChoiceStep word={word} words={words} pending={pending} onAnswer={onAnswer} />
      ) : (
        <FlipStep word={word} pending={pending} onAnswer={onAnswer} />
      )}
    </div>
  );
}

/** Trắc nghiệm nghĩa: pick the meaning of the Word, then see whether it was right. */
function ChoiceStep({
  word,
  words,
  pending,
  onAnswer,
}: {
  word: LibraryWord;
  words: LibraryWord[];
  pending: boolean;
  onAnswer: (correct: boolean) => void;
}) {
  // Shuffled once per question, as the step is keyed.
  const [choices] = useState(() => meaningChoices(word, words, Math.random));
  const [chosen, setChosen] = useState<string | null>(null);
  const correct = chosen === word.id;

  return (
    <>
      <section className="flex flex-col items-center justify-center gap-6 rounded-2xl bg-card px-5 py-8 text-center ring-1 ring-foreground/10">
        <WordFace word={word} />
      </section>
      <ul className="flex flex-col gap-2" aria-label="Chọn nghĩa đúng">
        {choices.map((choice) => {
          const isAnswer = choice.id === word.id;
          return (
            <li key={choice.id}>
              <Button
                variant="outline"
                disabled={chosen !== null}
                onClick={() => setChosen(choice.id)}
                className={cn(
                  "h-auto min-h-12 w-full justify-start py-3 text-left text-base whitespace-normal disabled:opacity-100",
                  chosen !== null && isAnswer && "border-primary bg-primary/10 text-primary",
                  chosen === choice.id && !isAnswer && "border-destructive bg-destructive/10 text-destructive",
                )}
              >
                {chosen !== null && isAnswer && <CircleCheck aria-label="Đúng" />}
                {chosen === choice.id && !isAnswer && <CircleX aria-label="Sai" />}
                {choice.meaning}
              </Button>
            </li>
          );
        })}
      </ul>
      {chosen !== null && (
        <div className="flex flex-col gap-2" aria-live="polite">
          <p className={correct ? "text-primary" : "text-destructive"}>
            {correct ? "Chính xác!" : "Chưa đúng. Từ này sẽ được hỏi lại ở cuối vòng."}
          </p>
          <Button size="lg" className="h-12" disabled={pending} onClick={() => onAnswer(correct)}>
            Tiếp tục
          </Button>
        </div>
      )}
    </>
  );
}

/** Lật thẻ: flip the Card, then say Chưa nhớ or Đã nhớ. */
function FlipStep({
  word,
  pending,
  onAnswer,
}: {
  word: LibraryWord;
  pending: boolean;
  onAnswer: (remembered: boolean) => void;
}) {
  const [flipped, setFlipped] = useState(false);
  return (
    <>
      <section
        aria-live="polite"
        className="flex flex-1 flex-col items-center justify-center gap-6 rounded-2xl bg-card px-5 py-8 text-center ring-1 ring-foreground/10"
      >
        <WordFace word={word} />
        {flipped && <WordBack word={word} />}
      </section>
      {flipped ? (
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tự chấm">
          <Button
            variant="destructive"
            className="h-14 text-base"
            disabled={pending}
            onClick={() => onAnswer(false)}
          >
            Chưa nhớ
          </Button>
          <Button className="h-14 text-base" disabled={pending} onClick={() => onAnswer(true)}>
            Đã nhớ
          </Button>
        </div>
      ) : (
        <Button size="lg" className="h-14 text-base" onClick={() => setFlipped(true)}>
          Lật thẻ
        </Button>
      )}
    </>
  );
}
