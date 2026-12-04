"use client";

import Link from "next/link";
import {
  createContext,
  use,
  useEffect,
  useEffectEvent,
  useState,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Check,
  CircleCheck,
  CircleX,
  Lightbulb,
  X,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { playFeedback } from "@/components/feedback-sound";
import { cn } from "@/lib/utils";
import type { Accent, LessonResult, LibraryWord } from "@/core";
import {
  choices,
  hint,
  matchesTerm,
  type Round,
  type Step,
} from "@/lib/lesson";
import { Ipa } from "@/app/ipa";
import { sayWord, WordAudioButton } from "@/components/word-audio-button";
import { WordExample } from "@/components/word-example";
import { partOfSpeechLabel } from "@/app/tu-vung-labels";

// Lessons on Words, shared by Học từ mới and Luyện lại.

/** What each round is called. */
const ROUND_NAMES: Record<Round, string> = {
  choice: "Quiz",
  reverse: "Quiz ngược",
  write: "Viết lại",
  flip: "Lật thẻ",
};

/**
 * What each round asks the Learner to do, above its question. Viết lại has
 * none: its box says it.
 */
const ROUND_PROMPTS: Record<Round, string | null> = {
  choice: "Chọn nghĩa đúng của từ",
  reverse: "Chọn từ đúng với nghĩa",
  write: null,
  flip: "Bạn có nhớ nghĩa của từ này?",
};

/** The accent whose IPA the Learner sees, from Cài đặt. */
export const AccentContext = createContext<Accent>("uk");

/** The card a Word, a question or a message sits on. */
export const card =
  "flex flex-col items-center justify-center gap-6 rounded-2xl bg-card px-5 py-8 text-center ring-1 ring-foreground/10 sm:px-8 sm:py-10";

/** The top of the session: the way out, what is being learned, and how far along. */
export function SessionHeader({
  backHref,
  exitLabel = "Thoát học từ mới",
  confirmExit = false,
  modeName,
  deckName,
  children,
}: {
  backHref: string;
  /** What the way out says to screen readers. */
  exitLabel?: string;
  /** Whether a lesson is under way, so leaving asks first: its progress is lost. */
  confirmExit?: boolean;
  modeName: string;
  deckName: string;
  children?: ReactNode;
}) {
  const exitClass = buttonVariants({ variant: "ghost", size: "icon-lg", className: "-ml-2 shrink-0" });
  return (
    <header className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        {confirmExit ? (
          <AlertDialog>
            <AlertDialogTrigger aria-label={exitLabel} className={exitClass}>
              <X />
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Thoát bài học?</AlertDialogTitle>
                <AlertDialogDescription>Tiến độ bài này sẽ không được lưu.</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel variant="default">Học tiếp</AlertDialogCancel>
                <Link href={backHref} className={buttonVariants({ variant: "outline" })}>
                  Thoát
                </Link>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        ) : (
          <Link href={backHref} aria-label={exitLabel} className={exitClass}>
            <X />
          </Link>
        )}
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-semibold tracking-tight">{deckName}</span>
          <span className="truncate text-sm text-muted-foreground">{modeName}</span>
        </div>
      </div>
      {children}
    </header>
  );
}

/** Where the lesson is: its rounds, done and to come, and how far the round has got. */
export function LessonProgress({ step, rounds }: { step: Step; rounds: readonly Round[] }) {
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
export function Message({
  icon,
  title,
  description,
  celebrate = false,
  children,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  /** Whether the icon pops in with a burst, for a finished lesson. */
  celebrate?: boolean;
  children?: ReactNode;
}) {
  return (
    <section className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
      <span aria-hidden className="relative">
        {celebrate && <Burst />}
        <span
          className={cn(
            "relative grid size-16 place-items-center rounded-full bg-primary/10 text-primary [&_svg]:size-8",
            celebrate && "motion-safe:animate-celebrate",
          )}
        >
          {icon}
        </span>
      </span>
      <div className="flex flex-col gap-1.5">
        <h1 className="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
        {description && <p className="max-w-sm text-muted-foreground text-pretty">{description}</p>}
      </div>
      {children}
    </section>
  );
}

const BURST_COLORS = ["bg-primary", "bg-amber-400", "bg-rose-400", "bg-sky-400", "bg-emerald-400"];

/** Dots flying out from the middle of a finished lesson's icon. */
function Burst() {
  return Array.from({ length: 10 }, (_, i) => (
    <span
      key={i}
      style={{ "--angle": `${i * 36}deg` } as CSSProperties}
      className={cn(
        "absolute top-1/2 left-1/2 -mt-1 -ml-1 size-2 rounded-full opacity-0 motion-safe:animate-burst",
        BURST_COLORS[i % BURST_COLORS.length],
      )}
    />
  ));
}

/** The accents a Word is given in, as Learners read their names. */
const ACCENTS: { accent: Accent; label: string }[] = [
  { accent: "uk", label: "Anh-Anh" },
  { accent: "us", label: "Anh-Mỹ" },
];

/**
 * The Word as the front of its Card shows it. Without its part of speech
 * under a meaning that already shows it.
 */
export function WordFace({
  word,
  autoPlay = false,
  partOfSpeech = true,
}: {
  word: LibraryWord;
  autoPlay?: boolean;
  partOfSpeech?: boolean;
}) {
  const accent = use(AccentContext);
  return (
    <div className="flex flex-col items-center gap-3">
      {partOfSpeech && (
        <Badge variant="secondary" className="h-7 px-3 text-sm">
          {partOfSpeechLabel(word.partOfSpeech)}
        </Badge>
      )}
      <h1 lang="en" className="font-term text-4xl font-bold break-words sm:text-5xl">
        {word.term}
      </h1>
      {/* Both accents as dictionary rows: label, IPA, then the speaker; the Learner's own plays as the card shows. */}
      <div className="mx-auto grid w-fit grid-cols-[auto_auto_auto] items-center gap-x-3 gap-y-1">
        {ACCENTS.map(({ accent: shown, label }) => (
          <div key={shown} className="contents">
            <Badge variant="outline" className="h-6 justify-self-start px-2 text-xs text-muted-foreground">
              {label}
            </Badge>
            <span className="text-left text-lg text-muted-foreground">
              <Ipa word={word} accent={shown} />
            </span>
            <WordAudioButton
              word={word}
              accent={shown}
              autoPlay={autoPlay && shown === accent}
              className="rounded-full bg-muted hover:bg-muted-foreground/15"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

/** The meaning and example of the Word, as the back of its Card shows them. */
export function WordBack({ word }: { word: LibraryWord }) {
  return (
    <div className="flex w-full flex-col items-center gap-4">
      <p className="text-2xl font-semibold text-balance sm:text-3xl">{word.meaning}</p>
      <ExampleBox word={word} />
    </div>
  );
}

/** The Word in its example sentence, with the sentence in Vietnamese. */
function ExampleBox({ word }: { word: LibraryWord }) {
  return (
    <div className="w-full rounded-2xl bg-muted/60 px-4 py-3 text-left">
      <p lang="en" className="font-medium">
        <WordExample word={word} />
      </p>
      <p className="text-sm text-muted-foreground">{word.exampleTranslation}</p>
    </div>
  );
}

export function LessonStep({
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
      {ROUND_PROMPTS[step.round] && (
        <p className="text-sm font-medium text-muted-foreground">{ROUND_PROMPTS[step.round]}</p>
      )}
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
      <Badge variant="secondary" className="h-7 px-3 text-sm">
        {partOfSpeechLabel(word.partOfSpeech)}
      </Badge>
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
        "flex items-start gap-3 rounded-2xl px-4 py-3 text-left motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2",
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

const OPTION_KEYS = ["A", "B", "C", "D"];

/** How long a right answer stays marked before the next question: the pop, then a beat to see it. */
const RIGHT_PAUSE_MS = 700;

/** Longer where the Word is heard once answered (Quiz ngược, Viết lại): time for it to be said. */
const SPOKEN_PAUSE_MS = 1300;

/**
 * Moves on by itself once the answer is right; only a miss waits for
 * Tiếp tục, so what went wrong can be read.
 */
function useMoveOnWhenRight(
  right: boolean,
  onAnswer: (correct: boolean) => void,
  pauseMs = RIGHT_PAUSE_MS,
) {
  const moveOn = useEffectEvent(() => onAnswer(true));
  useEffect(() => {
    if (!right) return;
    const timer = setTimeout(moveOn, pauseMs);
    return () => clearTimeout(timer);
  }, [right, pauseMs]);
}

/**
 * Quiz: pick the meaning of the Word. Quiz ngược (`reverse`): pick the Word
 * for its meaning. After a wrong pick nothing is shown twice: the right
 * option carries the answer, the wrong one says what it really is, and the
 * question's card adds the one thing still unseen, the Word in its example.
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
  const missed = chosen !== null && !correct;
  const accent = use(AccentContext);

  // Quiz ngược says the Word once answered, so it waits as Viết lại does.
  useMoveOnWhenRight(correct, onAnswer, reverse ? SPOKEN_PAUSE_MS : RIGHT_PAUSE_MS);

  return (
    <>
      {/* Compact from sm, with the options two by two, so a missed question fits a desktop screen unscrolled. */}
      <section className={cn(card, "sm:py-8")}>
        {/* Quiz says the Word as its card shows; Quiz ngược, whose card is the meaning, only once answered. */}
        {reverse ? <MeaningFace word={word} /> : <WordFace word={word} autoPlay />}
        {missed && (
          <div className="w-full border-t pt-6 motion-safe:animate-in motion-safe:fade-in">
            <ExampleBox word={word} />
          </div>
        )}
      </section>
      <ul
        className="grid grid-cols-1 gap-2 sm:grid-cols-2"
        aria-label={reverse ? "Chọn từ đúng" : "Chọn nghĩa đúng"}
      >
        {options.map((option, i) => {
          const isAnswer = option.id === word.id;
          const showRight = chosen !== null && isAnswer;
          const showWrong = chosen === option.id && !isAnswer;
          return (
            <li key={option.id}>
              <Button
                variant="outline"
                disabled={chosen !== null}
                onClick={() => {
                  setChosen(option.id);
                  playFeedback(isAnswer ? "right" : "wrong");
                  if (reverse) sayWord(word, accent);
                }}
                className={cn(
                  // Full height, so two options on one row match.
                  "h-full min-h-14 w-full justify-start gap-3 rounded-2xl px-3 py-3 text-left text-base whitespace-normal disabled:opacity-100",
                  showRight && "border-primary bg-primary/10 text-primary motion-safe:animate-answer-pop",
                  showWrong && "border-destructive bg-destructive/10 text-destructive motion-safe:animate-answer-shake",
                  // The rest step back, leaving the right and the wrong pick side by side.
                  chosen !== null && !showRight && !showWrong && "disabled:opacity-50",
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
                <span className="flex flex-1 flex-col gap-0.5">
                  <span lang={reverse ? "en" : undefined}>{label(option)}</span>
                  {/* What the wrong pick really is, so the two Words stay apart. */}
                  {showWrong && (
                    <span className="text-sm font-normal text-destructive/80">
                      {reverse ? (
                        <>nghĩa là {option.meaning}</>
                      ) : (
                        <>
                          là nghĩa của <span lang="en" className="font-medium">{option.term}</span>
                        </>
                      )}
                    </span>
                  )}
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
          {/* The marked options say it on screen; this says it to screen readers. */}
          <p role="status" className="sr-only">
            {correct ? "Đúng" : `Chưa đúng, đáp án là ${label(word)}`}
          </p>
          {missed && (
            <Button size="lg" className="h-12" autoFocus disabled={pending} onClick={() => onAnswer(false)}>
              Tiếp tục
            </Button>
          )}
        </div>
      )}
    </>
  );
}

/**
 * Viết lại: type the Word from its meaning, on the card under it, as if
 * writing it there. Each Gợi ý opens one more letter tile; opening them all
 * counts as a miss. Checked, the Word shows and is heard; a miss also shows
 * what was typed, struck out, over it.
 */
function WriteStep({ word, pending, onAnswer }: StepProps) {
  const [typed, setTyped] = useState("");
  const [revealed, setRevealed] = useState(0);
  const [result, setResult] = useState<boolean | null>(null);
  const shown = hint(word.term, revealed);
  useMoveOnWhenRight(result === true, onAnswer, SPOKEN_PAUSE_MS);

  function check(event: FormEvent) {
    event.preventDefault();
    if (!typed.trim() || result !== null) return;
    const right = matchesTerm(typed, word.term) && !shown.revealedAll;
    setResult(right);
    playFeedback(right ? "right" : "wrong");
  }

  return (
    <form onSubmit={check} className="flex flex-1 flex-col gap-4">
      <section
        className={cn(
          card,
          "flex-1",
          result === true && "motion-safe:animate-answer-pop",
          result === false && "motion-safe:animate-answer-shake",
        )}
      >
        <MeaningFace word={word} />
        {result === null ? (
          <div className="flex w-full max-w-md flex-col items-center gap-5">
            {revealed > 0 && <HintTiles term={word.term} revealed={revealed} label={shown.text} />}
            <Input
              autoFocus
              lang="en"
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              aria-label="Gõ từ có nghĩa này"
              placeholder="Gõ từ tiếng Anh"
              value={typed}
              disabled={pending}
              onChange={(e) => setTyped(e.target.value)}
              // Written on the card: an underline rather than a box.
              className="h-auto rounded-none border-0 border-b-2 border-input bg-transparent px-0 pb-2 text-center text-3xl font-semibold placeholder:text-xl placeholder:font-normal focus-visible:border-primary focus-visible:ring-0 md:text-3xl dark:bg-transparent"
            />
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4">
            {result === false && (
              <p className="flex flex-col items-center gap-1">
                <span className="text-xs text-muted-foreground">Bạn đã gõ</span>
                <span
                  lang="en"
                  className="text-2xl font-semibold break-all text-destructive line-through decoration-2"
                >
                  {typed.trim()}
                </span>
              </p>
            )}
            {/* Heard as it shows, right or wrong, so its spelling meets its sound. */}
            <WordFace word={word} partOfSpeech={false} autoPlay />
          </div>
        )}
      </section>
      {result === null ? (
        <div className="flex gap-2">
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
          <Button type="submit" size="lg" className="h-12 flex-1" disabled={pending || !typed.trim()}>
            Kiểm tra
          </Button>
        </div>
      ) : result ? (
        // The Word popping up says it; this says it to screen readers.
        <p role="status" className="sr-only">
          Đúng
        </p>
      ) : (
        <div className="flex flex-col gap-3">
          {/* What was typed against the Word says the rest; only a spent hint needs saying. */}
          {shown.revealedAll ? (
            <Feedback correct={false}>Bạn đã xem hết gợi ý, lần này tính là sai.</Feedback>
          ) : (
            <p role="status" className="sr-only">
              Chưa đúng, đáp án là {word.term}
            </p>
          )}
          <Button
            type="button"
            size="lg"
            className="h-12"
            autoFocus
            disabled={pending}
            onClick={() => onAnswer(false)}
          >
            Tiếp tục
          </Button>
        </div>
      )}
    </form>
  );
}

/** The Word's letters as tiles, the first `revealed` of them open, a gap between words. */
function HintTiles({ term, revealed, label }: { term: string; revealed: number; label: string }) {
  let index = 0;
  return (
    <p aria-label={`Gợi ý: ${label}`} className="flex flex-wrap justify-center gap-x-4 gap-y-2">
      {term.split(" ").map((part, w) => (
        <span key={w} aria-hidden className="flex gap-1">
          {[...part].map((letter, i) => {
            const open = index++ < revealed;
            return (
              <span
                key={i}
                lang="en"
                className={cn(
                  "grid size-9 place-items-center rounded-lg text-lg font-semibold",
                  open ? "bg-muted text-foreground" : "ring-1 ring-foreground/15 ring-inset",
                )}
              >
                {open ? letter : ""}
              </span>
            );
          })}
        </span>
      ))}
    </p>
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

/** How each Word of a finished lesson went: remembered, or missed. */
export function LessonResults({
  results,
  pool,
  label,
}: {
  results: LessonResult[];
  /** Words to find each result's term in. */
  pool: LibraryWord[];
  label: string;
}) {
  return (
    <ul className="flex flex-wrap justify-center gap-2" aria-label={label}>
      {results.map((r) => (
        <li key={r.wordId}>
          <Badge
            variant="outline"
            lang="en"
            className={cn("h-7 px-3 text-sm", r.missed && "border-destructive/40 text-destructive")}
          >
            {r.missed ? <CircleX aria-label="Cần ôn thêm" /> : <CircleCheck aria-label="Đã nhớ" />}
            {pool.find((w) => w.id === r.wordId)?.term}
          </Badge>
        </li>
      ))}
    </ul>
  );
}
