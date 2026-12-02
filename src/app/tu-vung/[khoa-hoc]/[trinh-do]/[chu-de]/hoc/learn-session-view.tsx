"use client";

import Link from "next/link";
import { createContext, use, useEffect, useState, useTransition, type FormEvent, type ReactNode } from "react";
import {
  Check,
  CircleCheck,
  CircleX,
  Lightbulb,
  PartyPopper,
  Plus,
  SkipForward,
  TriangleAlert,
  X,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import type { Accent, LessonResult, LibraryWord } from "@/core";
import {
  answer,
  choices,
  currentStep,
  DEEP_ROUNDS,
  hint,
  LESSON_SIZE,
  lessonResults,
  matchesTerm,
  QUICK_ROUNDS,
  startLesson,
  type Lesson,
  type Round,
  type Step,
} from "@/lib/lesson";
import { Ipa } from "@/app/ipa";
import { WordAudioButton } from "@/components/word-audio-button";
import { partOfSpeechLabel } from "@/app/tu-vung-labels";
import { finishLessonAction, markWordKnownAction, skipWordAction } from "./actions";

const ROUND_NAMES: Record<Round, string> = {
  intro: "Làm quen",
  choice: "Quiz",
  reverse: "Quiz ngược",
  write: "Viết lại",
  flip: "Lật thẻ",
};

/** What each round asks the Learner to do, above its question. */
const ROUND_PROMPTS: Record<Round, string> = {
  intro: "Nghe và làm quen với từ mới",
  choice: "Chọn nghĩa đúng của từ",
  reverse: "Chọn từ đúng với nghĩa",
  write: "Gõ từ có nghĩa này",
  flip: "Bạn có nhớ nghĩa của từ này?",
};

/** The ways to learn a lesson: Nạp sâu ghi nhớ, or Nạp nhanh với Flashcard. */
export type LessonMode = "sau" | "nhanh";

const MODES: Record<LessonMode, { name: string; rounds: readonly Round[] }> = {
  sau: { name: "Nạp sâu ghi nhớ", rounds: DEEP_ROUNDS },
  nhanh: { name: "Nạp nhanh với Flashcard", rounds: QUICK_ROUNDS },
};

/** The accent whose IPA the Learner sees, from Cài đặt. */
const AccentContext = createContext<Accent>("uk");

/** The card a Word, a question or a message sits on. */
const card =
  "flex flex-col items-center justify-center gap-6 rounded-3xl bg-card px-5 py-8 text-center shadow-sm ring-1 ring-foreground/10 sm:px-8 sm:py-10";

/**
 * A Learn Session: the Learner sorts the Deck's Words into Học, Biết rồi
 * and Để sau, which puts a Word at the end of the queue; once LESSON_SIZE
 * Words are picked for Học, a lesson on them
 * starts in the chosen mode, and its end makes them Cards.
 */
export function LearnSessionView({
  mode,
  deckName,
  backHref,
  words,
  pool,
  newWordsLeftToday,
  overloaded,
  accent,
}: {
  mode: LessonMode;
  deckName: string;
  /** The level page the Deck is on, to leave the session for. */
  backHref: string;
  /** The Words still to sort: unsorted ones in Deck order, then those put off. */
  words: LibraryWord[];
  /** Every Word of the Deck, for the wrong options in a Quiz. */
  pool: LibraryWord[];
  newWordsLeftToday: number;
  /** Whether so many Cards are due that the Learner should review first. */
  overloaded: boolean;
  accent: Accent;
}) {
  /** The Words still to sort this visit; the first is shown. */
  const [queue, setQueue] = useState(words);
  const [picked, setPicked] = useState<LibraryWord[]>([]);
  const [leftToday, setLeftToday] = useState(newWordsLeftToday);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  /** Answers given so far, so each question gets fresh state. */
  const [answers, setAnswers] = useState(0);
  /** How the lesson just saved went, shown until the Learner goes on. */
  const [finished, setFinished] = useState<LessonResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const word = queue[0] as LibraryWord | undefined;
  const canPick = picked.length < leftToday;

  function start(lessonWords: LibraryWord[]) {
    setLesson(startLesson(lessonWords.map((w) => w.id), MODES[mode].rounds));
  }

  function pick() {
    if (!word || !canPick || pending) return;
    const next = [...picked, word];
    setQueue((q) => q.slice(1));
    if (next.length >= LESSON_SIZE) start(next);
    else setPicked(next);
  }

  /**
   * Saves the Learner's Để sau or Biết rồi for the Word, then moves on; a
   * Word put off goes to the end of the queue.
   */
  function saveChoice(choice: "later" | "known") {
    if (!word || pending) return;
    setError(null);
    startTransition(async () => {
      try {
        if (choice === "later") {
          await skipWordAction(word.id);
          setQueue(([first, ...rest]) => [...rest, first]);
        } else {
          await markWordKnownAction(word.id);
          setQueue((q) => q.slice(1));
        }
      } catch {
        setError("Chưa lưu được lựa chọn của bạn. Hãy thử lại.");
      }
    });
  }

  /** Saves a finished lesson, making its Words the Learner's Cards. */
  function save(done: Lesson) {
    const results = lessonResults(done);
    setError(null);
    startTransition(async () => {
      try {
        const outcome = await finishLessonAction(results);
        setLesson(null);
        setPicked([]);
        if (outcome.ok) {
          setLeftToday((l) => l - results.length);
          setFinished(results);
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

  const errorAlert = error && (
    <Alert variant="destructive">
      <TriangleAlert aria-hidden />
      <AlertDescription>{error}</AlertDescription>
    </Alert>
  );

  function frame(progress: ReactNode, body: ReactNode) {
    return (
      <AccentContext value={accent}>
        <SessionHeader backHref={backHref} modeName={MODES[mode].name} deckName={deckName}>
          {progress}
        </SessionHeader>
        {errorAlert}
        {body}
      </AccentContext>
    );
  }

  if (lesson) {
    const step = currentStep(lesson);
    return frame(
      step && <LessonProgress step={step} rounds={lesson.rounds} />,
      step ? (
        <LessonStep key={answers} step={step} words={pool} pending={pending} onAnswer={onAnswer} />
      ) : (
        <Message icon={<PartyPopper />} title="Đang lưu bài học…">
          {error && (
            <Button size="lg" className="h-11 px-6" onClick={() => save(lesson)} disabled={pending}>
              Thử lại
            </Button>
          )}
        </Message>
      ),
    );
  }

  if (finished) {
    const canLearnMore = queue.length > 0 && leftToday > 0;
    const missed = finished.filter((r) => r.missed).length;
    return frame(
      null,
      <Message
        icon={<PartyPopper />}
        title="Xong một bài!"
        description={
          missed > 0
            ? `${finished.length} từ mới đã vào lịch ôn tập. ${missed} từ bạn còn nhầm sẽ được nhắc ôn sớm hơn.`
            : `${finished.length} từ mới đã vào lịch ôn tập của bạn.`
        }
      >
        <ul className="flex flex-wrap justify-center gap-2" aria-label="Các từ vừa học">
          {finished.map((r) => {
            const w = pool.find((p) => p.id === r.wordId);
            return (
              <li key={r.wordId}>
                <Badge
                  variant="outline"
                  lang="en"
                  className={cn("h-7 px-3 text-sm", r.missed && "border-destructive/40 text-destructive")}
                >
                  {r.missed ? <CircleX aria-label="Cần ôn thêm" /> : <CircleCheck aria-label="Đã nhớ" />}
                  {w?.term}
                </Badge>
              </li>
            );
          })}
        </ul>
        <div className="flex flex-wrap justify-center gap-2">
          {canLearnMore && (
            <Button size="lg" className="h-11 px-6" onClick={() => setFinished(null)}>
              Học tiếp
            </Button>
          )}
          <Link
            href={backHref}
            className={buttonVariants({
              variant: canLearnMore ? "outline" : "default",
              size: "lg",
              className: "h-11 px-6",
            })}
          >
            Về các chủ đề
          </Link>
        </div>
      </Message>,
    );
  }

  if (!word) {
    return frame(
      null,
      picked.length > 0 ? (
        <Message
          icon={<Check />}
          title="Đã phân loại hết từ của bộ này"
          description={`Bạn đã chọn ${picked.length} từ để học.`}
        >
          <Button size="lg" className="h-11 px-6" onClick={() => start(picked)}>
            Vào bài với {picked.length} từ
          </Button>
        </Message>
      ) : (
        <Message
          icon={<CircleCheck />}
          title="Không còn từ mới"
          description="Bạn đã học mọi từ của bộ này. Hãy chọn một chủ đề khác."
        >
          <Link href={backHref} className={buttonVariants({ size: "lg", className: "h-11 px-6" })}>
            Về các chủ đề
          </Link>
        </Message>
      ),
    );
  }

  return frame(
    <PickProgress picked={picked.length} left={queue.length} />,
    <>
      {overloaded && (
        <Alert>
          <TriangleAlert aria-hidden />
          <AlertTitle>Bạn đang có nhiều thẻ đến hạn</AlertTitle>
          <AlertDescription>
            Hãy ôn bớt trước khi nạp thêm để khỏi quá tải. <Link href="/hoc/on-tap">Ôn tập ngay</Link>
          </AlertDescription>
        </Alert>
      )}

      <section aria-live="polite" aria-label="Từ cần phân loại" className={cn(card, "flex-1")}>
        <WordFace word={word} />
        <WordBack word={word} />
      </section>

      {picked.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted-foreground">Sẽ học:</span>
          {picked.map((w) => (
            <Badge key={w.id} variant="secondary" lang="en">
              {w.term}
            </Badge>
          ))}
        </div>
      )}

      {!canPick && (
        <p className="text-sm text-muted-foreground">
          Hôm nay bạn đã chọn đủ số từ mới tối đa. Bạn vẫn có thể chọn Biết rồi hoặc Để sau.
        </p>
      )}

      <div className="sticky bottom-0 -mx-4 flex flex-col gap-2 bg-background/95 px-4 pt-2 pb-4 backdrop-blur-sm sm:-mx-6 sm:px-6">
        <div className="grid grid-cols-[1fr_1fr_1.4fr] gap-2" role="group" aria-label="Phân loại từ">
          <Button
            variant="ghost"
            className="h-14 text-base text-muted-foreground"
            disabled={pending}
            onClick={() => saveChoice("later")}
          >
            <SkipForward aria-hidden />
            Để sau
          </Button>
          <Button
            variant="outline"
            className="h-14 text-base"
            disabled={pending}
            onClick={() => saveChoice("known")}
          >
            <Check aria-hidden />
            Biết rồi
          </Button>
          <Button className="h-14 text-base" disabled={pending || !canPick} onClick={pick}>
            <Plus aria-hidden />
            Học
          </Button>
        </div>
        {/* Past today's limit, the Words picked so far make the lesson. */}
        {!canPick && picked.length > 0 && (
          <Button variant="secondary" disabled={pending} onClick={() => start(picked)}>
            Vào bài ngay với {picked.length} từ
          </Button>
        )}
      </div>
    </>,
  );
}

/** The top of the session: the way out, what is being learned, and how far along. */
function SessionHeader({
  backHref,
  modeName,
  deckName,
  children,
}: {
  backHref: string;
  modeName: string;
  deckName: string;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Link
          href={backHref}
          aria-label="Thoát học từ mới"
          className={buttonVariants({ variant: "ghost", size: "icon-lg", className: "-ml-2 shrink-0" })}
        >
          <X />
        </Link>
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-xs font-medium text-primary">{modeName}</span>
          <span className="truncate font-semibold tracking-tight">{deckName}</span>
        </div>
      </div>
      {children}
    </header>
  );
}

/** How many Words are picked for the coming lesson, as LESSON_SIZE slots. */
function PickProgress({ picked, left }: { picked: number; left: number }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-1.5" aria-hidden>
        {Array.from({ length: LESSON_SIZE }, (_, i) => (
          <span
            key={i}
            className={cn(
              "h-1.5 flex-1 rounded-full transition-colors duration-300",
              i < picked ? "bg-primary" : "bg-muted",
            )}
          />
        ))}
      </div>
      <p className="flex justify-between gap-4 text-sm text-muted-foreground tabular-nums">
        <span>
          Đã chọn <span className="font-medium text-foreground">{picked}/{LESSON_SIZE}</span> từ để học
        </span>
        <span>Còn {left} từ</span>
      </p>
    </div>
  );
}

/** Where the lesson is: its rounds, done and to come, and how far the round has got. */
function LessonProgress({ step, rounds }: { step: Step; rounds: readonly Round[] }) {
  return (
    <div className="flex flex-col gap-2">
      {rounds.length > 1 && (
        <ol className="flex flex-wrap gap-1.5 text-xs" aria-label="Các bước của bài">
          {rounds.map((round, i) => (
            <li
              key={round}
              aria-current={i === step.roundIndex ? "step" : undefined}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-medium",
                i < step.roundIndex && "bg-primary/10 text-primary",
                i === step.roundIndex && "bg-primary text-primary-foreground",
                i > step.roundIndex && "bg-muted text-muted-foreground",
              )}
            >
              {i < step.roundIndex && <Check aria-hidden className="size-3" />}
              {ROUND_NAMES[round]}
            </li>
          ))}
        </ol>
      )}
      <Progress
        value={step.done}
        max={step.total}
        aria-label={`${ROUND_NAMES[step.round]}: ${step.done}/${step.total} từ`}
        className="flex-nowrap items-center"
      >
        <span className="order-last text-xs text-muted-foreground tabular-nums">
          {step.done}/{step.total}
        </span>
      </Progress>
    </div>
  );
}

/** A screen between lessons: an icon, what happened, and what to do next. */
function Message({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
      <span
        aria-hidden
        className="grid size-16 place-items-center rounded-full bg-primary/10 text-primary [&_svg]:size-8"
      >
        {icon}
      </span>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
        {description && <p className="max-w-sm text-muted-foreground text-pretty">{description}</p>}
      </div>
      {children}
    </section>
  );
}

/** The Word as the front of its Card shows it. */
function WordFace({ word, autoPlay = false }: { word: LibraryWord; autoPlay?: boolean }) {
  const accent = use(AccentContext);
  return (
    <div className="flex flex-col items-center gap-3">
      <Badge variant="secondary">{partOfSpeechLabel(word.partOfSpeech)}</Badge>
      <h1 lang="en" className="text-4xl font-semibold tracking-tight break-words sm:text-5xl">
        {word.term}
      </h1>
      <div className="flex items-center gap-1">
        <p className="text-lg text-muted-foreground">
          <Ipa word={word} accent={accent} />
        </p>
        <WordAudioButton word={word} accent={accent} autoPlay={autoPlay} />
      </div>
    </div>
  );
}

/** The meaning and example of the Word, as the back of its Card shows them. */
function WordBack({ word }: { word: LibraryWord }) {
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <p className="text-2xl font-medium text-balance">{word.meaning}</p>
      <div className="w-full rounded-2xl bg-muted/60 px-4 py-3 text-left">
        <p lang="en" className="font-medium">
          {word.example}
        </p>
        <p className="text-sm text-muted-foreground">{word.exampleTranslation}</p>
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
  const props = { word, pending, onAnswer };
  return (
    <div className="flex flex-1 flex-col gap-4">
      <p className="text-sm font-medium text-muted-foreground">{ROUND_PROMPTS[step.round]}</p>
      {step.round === "intro" && <IntroStep {...props} />}
      {step.round === "choice" && <QuizStep {...props} words={words} reverse={false} />}
      {step.round === "reverse" && <QuizStep {...props} words={words} reverse />}
      {step.round === "write" && <WriteStep {...props} />}
      {step.round === "flip" && <FlipStep {...props} />}
    </div>
  );
}

type StepProps = {
  word: LibraryWord;
  pending: boolean;
  onAnswer: (correct: boolean) => void;
};

/** The meaning of the Word, as Quiz ngược and Viết lại ask from it. */
function MeaningFace({ word }: { word: LibraryWord }) {
  return (
    <div className="flex flex-col items-center gap-3">
      <Badge variant="secondary">{partOfSpeechLabel(word.partOfSpeech)}</Badge>
      <p className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">{word.meaning}</p>
    </div>
  );
}

/** Whether an answer was right, and what to know about it. */
function Feedback({ correct, children }: { correct: boolean; children: ReactNode }) {
  return (
    <div
      role="status"
      className={cn(
        "flex items-start gap-3 rounded-2xl px-4 py-3 text-left",
        correct ? "bg-primary/10 text-primary" : "bg-destructive/10 text-destructive",
      )}
    >
      {correct ? (
        <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0" />
      ) : (
        <CircleX aria-hidden className="mt-0.5 size-5 shrink-0" />
      )}
      <p className="font-medium">{children}</p>
    </div>
  );
}

/** A box to type the Word in, sent with Enter or the button. */
function TermForm({
  label,
  disabled,
  onSubmit,
  children,
}: {
  label: string;
  disabled: boolean;
  onSubmit: (typed: string) => void;
  children?: ReactNode;
}) {
  const [typed, setTyped] = useState("");
  function submit(event: FormEvent) {
    event.preventDefault();
    if (typed.trim()) onSubmit(typed);
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <Input
        autoFocus
        lang="en"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        aria-label={label}
        placeholder="Gõ từ tiếng Anh…"
        value={typed}
        disabled={disabled}
        onChange={(e) => setTyped(e.target.value)}
        className="h-14 rounded-2xl px-4 text-center text-lg"
      />
      <div className="flex gap-2">
        {children}
        <Button type="submit" size="lg" className="h-12 flex-1" disabled={disabled || !typed.trim()}>
          Kiểm tra
        </Button>
      </div>
    </form>
  );
}

/** Làm quen: the whole Card, heard as it shows, then on. Not scored. */
function IntroStep({ word, pending, onAnswer }: StepProps) {
  return (
    <>
      <section className={cn(card, "flex-1")}>
        <WordFace word={word} autoPlay />
        <WordBack word={word} />
      </section>
      <Button size="lg" className="h-12" autoFocus disabled={pending} onClick={() => onAnswer(true)}>
        Tiếp tục
      </Button>
    </>
  );
}

const OPTION_KEYS = ["A", "B", "C", "D"];

/**
 * Quiz: pick the meaning of the Word. Quiz ngược (`reverse`): pick the Word
 * for its meaning. A wrong pick shows the Word's Card again before moving on.
 */
function QuizStep({
  word,
  words,
  reverse,
  pending,
  onAnswer,
}: StepProps & { words: LibraryWord[]; reverse: boolean }) {
  const label = (w: LibraryWord) => (reverse ? w.term : w.meaning);
  // Shuffled once per question, as the step is keyed.
  const [options] = useState(() => choices(word, words, label, Math.random));
  const [chosen, setChosen] = useState<string | null>(null);
  const correct = chosen === word.id;

  return (
    <>
      <section className={card}>{reverse ? <MeaningFace word={word} /> : <WordFace word={word} />}</section>
      <ul className="flex flex-col gap-2" aria-label={reverse ? "Chọn từ đúng" : "Chọn nghĩa đúng"}>
        {options.map((option, i) => {
          const isAnswer = option.id === word.id;
          const showRight = chosen !== null && isAnswer;
          const showWrong = chosen === option.id && !isAnswer;
          return (
            <li key={option.id}>
              <Button
                variant="outline"
                disabled={chosen !== null}
                onClick={() => setChosen(option.id)}
                className={cn(
                  "h-auto min-h-14 w-full justify-start gap-3 rounded-2xl px-3 py-3 text-left text-base whitespace-normal disabled:opacity-100",
                  showRight && "border-primary bg-primary/10 text-primary",
                  showWrong && "border-destructive bg-destructive/10 text-destructive",
                  chosen !== null && !showRight && !showWrong && "opacity-60",
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    "grid size-7 shrink-0 place-items-center rounded-lg bg-muted text-xs font-semibold text-muted-foreground",
                    showRight && "bg-primary text-primary-foreground",
                    showWrong && "bg-destructive text-white",
                  )}
                >
                  {showRight ? <Check className="size-4" /> : showWrong ? <X className="size-4" /> : OPTION_KEYS[i]}
                </span>
                <span lang={reverse ? "en" : undefined} className="flex-1">
                  {label(option)}
                </span>
                {showRight && <span className="sr-only">Đúng</span>}
                {showWrong && <span className="sr-only">Sai</span>}
              </Button>
            </li>
          );
        })}
      </ul>
      {chosen !== null && (
        <div className="flex flex-col gap-3">
          {correct ? (
            <Feedback correct>Chính xác!</Feedback>
          ) : (
            <>
              <Feedback correct={false}>Chưa đúng. Xem lại từ này, nó sẽ được hỏi lại ở cuối bước.</Feedback>
              <section className={card}>
                <WordFace word={word} />
                <WordBack word={word} />
              </section>
            </>
          )}
          <Button size="lg" className="h-12" autoFocus disabled={pending} onClick={() => onAnswer(correct)}>
            Tiếp tục
          </Button>
        </div>
      )}
    </>
  );
}

/**
 * Viết lại: type the Word from its meaning. Each Gợi ý shows one more
 * letter; showing them all counts as a miss.
 */
function WriteStep({ word, pending, onAnswer }: StepProps) {
  const [revealed, setRevealed] = useState(0);
  const [result, setResult] = useState<boolean | null>(null);
  const shown = hint(word.term, revealed);

  return (
    <>
      <section className={cn(card, "flex-1")}>
        <MeaningFace word={word} />
        {revealed > 0 && result === null && (
          <p
            lang="en"
            className="rounded-2xl bg-muted/60 px-4 py-2 font-mono text-2xl tracking-[0.3em]"
            aria-label={`Gợi ý: ${shown.text}`}
          >
            {shown.text}
          </p>
        )}
        {result !== null && <WordFace word={word} />}
      </section>
      {result === null ? (
        <TermForm
          label="Gõ từ có nghĩa này"
          disabled={pending}
          onSubmit={(typed) => setResult(matchesTerm(typed, word.term) && !shown.revealedAll)}
        >
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="h-12"
            disabled={pending || shown.revealedAll}
            onClick={() => setRevealed((r) => r + 1)}
          >
            <Lightbulb aria-hidden />
            Gợi ý
          </Button>
        </TermForm>
      ) : (
        <div className="flex flex-col gap-3">
          <Feedback correct={result}>
            {result
              ? "Chính xác!"
              : shown.revealedAll
                ? "Bạn đã xem hết đáp án, lần này tính là sai. Từ này sẽ được hỏi lại ở cuối bước."
                : "Chưa đúng. Từ này sẽ được hỏi lại ở cuối bước."}
          </Feedback>
          <Button size="lg" className="h-12" autoFocus disabled={pending} onClick={() => onAnswer(result)}>
            Tiếp tục
          </Button>
        </div>
      )}
    </>
  );
}

/**
 * Lật thẻ: Hiện đáp án (Space), then say Chưa nhớ or Đã nhớ. A Card marked
 * Chưa nhớ comes back later in the lesson.
 */
function FlipStep({ word, pending, onAnswer }: StepProps) {
  const [flipped, setFlipped] = useState(false);

  // Space shows the answer.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (!flipped && event.key === " ") {
        event.preventDefault();
        setFlipped(true);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [flipped]);

  return (
    <>
      <section aria-live="polite" className={cn(card, "flex-1")}>
        <WordFace word={word} />
        {flipped ? (
          <WordBack word={word} />
        ) : (
          <p className="text-sm text-muted-foreground">Nhớ lại nghĩa của từ trước khi xem đáp án.</p>
        )}
      </section>
      {flipped ? (
        <div className="grid grid-cols-2 gap-2" role="group" aria-label="Tự chấm">
          <Button
            variant="outline"
            className="h-14 border-destructive/40 text-base text-destructive hover:bg-destructive/10 hover:text-destructive"
            disabled={pending}
            onClick={() => onAnswer(false)}
          >
            <X aria-hidden />
            Chưa nhớ
          </Button>
          <Button className="h-14 text-base" disabled={pending} onClick={() => onAnswer(true)}>
            <Check aria-hidden />
            Đã nhớ
          </Button>
        </div>
      ) : (
        <Button
          size="lg"
          className="h-14 text-base"
          aria-keyshortcuts="Space"
          onClick={() => setFlipped(true)}
        >
          Hiện đáp án
          <kbd className="ml-1 rounded border border-current/30 px-1.5 text-xs font-normal opacity-75">
            Space
          </kbd>
        </Button>
      )}
    </>
  );
}
