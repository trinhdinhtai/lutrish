"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type RefObject } from "react";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleX,
  Play,
  RotateCcw,
  TriangleAlert,
  Volume2,
} from "lucide-react";
import { playFeedback } from "@/components/feedback-sound";
import { KeyHint, SessionHeader } from "@/components/lesson";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { OpenedDictationLesson } from "@/core";
import { isDictationRight } from "@/core/dictation-text";
import { cn } from "@/lib/utils";

/** Why the Learner's line did not pass, until they change it. */
type Problem = "blank" | "wrong";

const PROBLEMS: Record<Problem, string> = {
  blank: "Bạn chưa gõ gì. Hãy nghe rồi gõ lại câu.",
  wrong: "Chưa đúng. Hãy nghe lại rồi sửa tiếp.",
};

/** Leaves the focus, and so a phone's keyboard, in the box when a button beside it is pressed. */
function keepFocus(event: MouseEvent) {
  event.preventDefault();
}

/**
 * A Dictation Lesson: the Learner hears a line, types it whole and presses
 * Enter to check it. Right shows the line as written with its translation,
 * and Enter goes on; wrong keeps what they typed. What they type in each
 * line stays while they move between lines, but not after they leave.
 */
export function DictationView({ lesson }: { lesson: OpenedDictationLesson }) {
  const { lines, collection } = lesson;
  const [position, setPosition] = useState(0);
  /** What the Learner typed, by line. */
  const [typed, setTyped] = useState<Record<number, string>>({});
  /** The lines typed right. */
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());
  const [problem, setProblem] = useState<Problem | null>(null);
  /** Whether the Learner has pressed play: from then on a new line plays by itself. */
  const [started, setStarted] = useState(false);
  /** Whether the line's audio would not load. */
  const [failed, setFailed] = useState(false);
  const player = useRef<HTMLAudioElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  const line = lines[position];
  const next = lines.at(position + 1);
  const text = typed[position] ?? "";
  const right = done.has(position);
  const listHref = `/luyen-chinh-ta/${collection.slug}`;

  /** Plays the line from its start, loading it again if that failed before. */
  function play() {
    const audio = player.current;
    if (!audio) return;
    if (audio.error) audio.load();
    audio.currentTime = 0;
    audio.play().catch((error: unknown) => {
      // Any other reason, such as another line taking over, is no fault of the file.
      if (error instanceof DOMException && error.name === "NotSupportedError") setFailed(true);
    });
  }

  function pressPlay() {
    setStarted(true);
    setFailed(false);
    play();
    input.current?.focus();
  }

  function goTo(to: number) {
    if (to === position || !(to in lines)) return;
    setPosition(to);
    setProblem(null);
    setFailed(false);
  }

  // A new line, once the player has its audio.
  const shown = useRef(position);
  useEffect(() => {
    if (shown.current === position) return;
    shown.current = position;
    if (started) play();
    input.current?.focus();
  }, [position, started]);

  // Next keeps a page left behind in the document, hidden, where its audio
  // would go on playing.
  useEffect(() => {
    const audio = player.current;
    return () => audio?.pause();
  }, []);

  function check() {
    // Back from the Kiểm tra button, to fix the line or go on with Enter.
    input.current?.focus();
    if (!text.trim()) setProblem("blank");
    else if (isDictationRight(line, text)) {
      setProblem(null);
      setDone((before) => new Set(before).add(position));
      playFeedback("right");
    } else {
      setProblem("wrong");
      playFeedback("wrong");
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter") return;
    // This Enter ends a letter a Vietnamese keyboard is still composing.
    // Safari says so only by the old key code 229.
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    if (event.repeat) return;
    if (right) goTo(position + 1);
    else check();
  }

  return (
    <>
      <h1 className="sr-only">Luyện chính tả: {lesson.title}</h1>
      <SessionHeader
        backHref={listHref}
        exitLabel="Thoát bài chính tả"
        deckName={lesson.title}
        modeName={collection.name}
        aside={<LinePicker count={lines.length} position={position} done={done} onPick={goTo} />}
      >
        <LinesDone count={lines.length} position={position} done={done} onPick={goTo} />
      </SessionHeader>

      {/* One player for every line: a phone lets it play by itself once a tap has played it. */}
      <audio ref={player} src={line.audio} preload="auto" onError={() => setFailed(true)} />
      {next && <audio key={next.audio} src={next.audio} preload="auto" />}

      {/* Two halves, as the card of a Learn Session: what is heard, then what is written. */}
      <section
        data-typing-card
        aria-label={`Câu ${position + 1} trên ${lines.length}`}
        className={cn(
          "flex flex-1 flex-col overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10",
          right && "motion-safe:animate-answer-pop",
          problem === "wrong" && "motion-safe:animate-answer-shake",
        )}
      >
        <div className="flex flex-1 basis-0 flex-col items-center justify-center px-5 py-6 sm:px-8 typing:flex-none typing:basis-auto typing:py-1">
          {failed ? (
            <div role="alert" className="flex flex-col items-center gap-4 text-center typing:py-4">
              <TriangleAlert aria-hidden className="size-8 text-destructive" />
              <div className="flex flex-col gap-1">
                <p className="font-medium">Không tải được âm thanh của câu này</p>
                <p className="text-sm text-muted-foreground">Hãy kiểm tra kết nối mạng rồi thử lại.</p>
              </div>
              <Button variant="outline" size="lg" className="h-11 px-5" onClick={pressPlay}>
                <RotateCcw aria-hidden />
                Thử lại
              </Button>
            </div>
          ) : (
            <ListenButton player={player} started={started} onListen={pressPlay} />
          )}
        </div>

        <div className="flex flex-1 basis-0 flex-col items-center justify-center gap-4 border-t px-5 py-6 text-center sm:px-8 typing:justify-start typing:py-4">
          <div className={cn("flex w-full flex-col items-center", right && "gap-1")}>
            {/* Right, the box steps back to what was typed, to hold against the line as written. */}
            <Label htmlFor="cau-vua-nghe" className={right ? "text-xs text-muted-foreground" : "sr-only"}>
              {right ? "Bạn đã gõ" : "Gõ lại câu vừa nghe"}
            </Label>
            <Textarea
              ref={input}
              id="cau-vua-nghe"
              lang="en"
              rows={1}
              placeholder="Gõ lại câu bạn nghe được"
              value={text}
              // One line of speech: a pasted or composed line break is a space.
              onChange={(event) => {
                setTyped({ ...typed, [position]: event.target.value.replace(/\n/g, " ") });
                setProblem(null);
              }}
              onKeyDown={onKeyDown}
              readOnly={right}
              aria-invalid={problem === "wrong" || undefined}
              aria-describedby="ket-qua"
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="done"
              // Written on the card, as in Viết lại: an underline rather than a box.
              className={cn(
                "min-h-0 max-w-xl resize-none rounded-none border-0 bg-transparent px-0 text-center focus-visible:ring-0 aria-invalid:ring-0 dark:bg-transparent",
                right
                  ? "py-0 text-base text-muted-foreground md:text-base"
                  : "border-b-2 border-input pt-0 pb-2 text-xl font-medium placeholder:font-normal focus-visible:border-primary aria-invalid:border-destructive sm:text-2xl md:text-2xl",
              )}
            />
          </div>

          <div id="ket-qua" aria-live="polite" className="flex min-h-6 max-w-xl flex-col items-center gap-2">
            {problem && (
              <p
                className={cn(
                  "flex items-center gap-2",
                  problem === "wrong" ? "font-medium text-destructive" : "text-muted-foreground",
                )}
              >
                {problem === "wrong" && <CircleX aria-hidden className="size-5 shrink-0" />}
                {PROBLEMS[problem]}
              </p>
            )}
            {right && (
              <>
                <p className="flex items-center gap-1.5 text-sm font-medium text-primary">
                  <CircleCheck aria-hidden className="size-4 shrink-0" />
                  Đúng rồi!
                </p>
                <p lang="en" className="text-xl font-semibold tracking-tight text-balance sm:text-2xl">
                  {line.english}
                </p>
                <p className="text-muted-foreground text-balance">{line.vietnamese}</p>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Within reach of a thumb, and in sight over a phone's keyboard. */}
      <div className="sticky bottom-0 -mx-4 -mb-6 flex gap-2 bg-background/95 px-4 pt-2 pb-4 backdrop-blur-sm sm:-mx-6 sm:px-6">
        <Button
          variant="outline"
          className="size-12 bg-card hover:bg-muted dark:bg-card"
          aria-label="Câu trước"
          disabled={position === 0}
          onMouseDown={keepFocus}
          onClick={() => goTo(position - 1)}
        >
          <ChevronLeft />
        </Button>
        {!right ? (
          // Until the first listen, that is the one amber button.
          <Button
            variant={started ? "default" : "outline"}
            className={cn("h-12 flex-1 text-base", !started && "bg-card hover:bg-muted dark:bg-card")}
            onMouseDown={keepFocus}
            onClick={check}
          >
            Kiểm tra
            <KeyHint>Enter</KeyHint>
          </Button>
        ) : next ? (
          <Button
            className="h-12 flex-1 text-base"
            onMouseDown={keepFocus}
            onClick={() => goTo(position + 1)}
          >
            Câu tiếp theo
            <KeyHint>Enter</KeyHint>
          </Button>
        ) : (
          <Link href={listHref} className={buttonVariants({ className: "h-12 flex-1 text-base" })}>
            Chọn bài khác
          </Link>
        )}
        <Button
          variant="outline"
          className="size-12 bg-card hover:bg-muted dark:bg-card"
          aria-label="Câu sau"
          disabled={!next}
          onMouseDown={keepFocus}
          onClick={() => goTo(position + 1)}
        >
          <ChevronRight />
        </Button>
      </div>
    </>
  );
}

/**
 * Plays the line from its start. While it plays, a ring around the button
 * fills as far as it has got.
 */
function ListenButton({
  player,
  started,
  onListen,
}: {
  player: RefObject<HTMLAudioElement | null>;
  started: boolean;
  onListen: () => void;
}) {
  const [playing, setPlaying] = useState(false);
  /** How much of the line has been heard, from 0 to 1. */
  const [heard, setHeard] = useState(0);

  useEffect(() => {
    const audio = player.current;
    if (!audio) return;
    const follow = () => {
      setPlaying(!audio.paused && !audio.ended);
      setHeard(audio.duration ? audio.currentTime / audio.duration : 0);
    };
    const events = ["play", "timeupdate", "pause", "ended", "emptied"];
    events.forEach((event) => audio.addEventListener(event, follow));
    return () => events.forEach((event) => audio.removeEventListener(event, follow));
  }, [player]);

  const Icon = playing ? Volume2 : started ? RotateCcw : Play;
  return (
    <Button
      variant="ghost"
      className="group h-auto flex-col gap-3 rounded-2xl p-3 text-base typing:flex-row typing:py-2 hover:bg-transparent dark:hover:bg-transparent"
      onMouseDown={keepFocus}
      onClick={onListen}
    >
      <span
        className={cn(
          "relative grid size-24 typing:size-12 place-items-center rounded-full transition-colors duration-200",
          started
            ? "bg-primary/10 text-primary group-hover:bg-primary/15"
            : "bg-primary text-primary-foreground group-hover:bg-primary/80",
        )}
      >
        <svg
          aria-hidden
          viewBox="0 0 100 100"
          className={cn(
            "absolute inset-0 size-full -rotate-90 transition-opacity duration-300",
            !playing && "opacity-0",
          )}
        >
          <circle
            cx="50"
            cy="50"
            r="48"
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray={1}
            strokeDashoffset={1 - heard}
            // The browser tells how far it has got about four times a second.
            className="stroke-primary transition-[stroke-dashoffset] duration-300 ease-linear"
          />
        </svg>
        <Icon aria-hidden className="size-9 typing:size-5" />
      </span>
      {started ? "Nghe lại" : "Nghe câu này"}
    </Button>
  );
}

/**
 * A mark for each line: filled once typed right, and darker for the one
 * shown. Pressing a mark goes to its line.
 */
function LinesDone({
  count,
  position,
  done,
  onPick,
}: {
  count: number;
  position: number;
  done: ReadonlySet<number>;
  onPick: (position: number) => void;
}) {
  return (
    <div role="group" aria-label={`Các câu, đã gõ đúng ${done.size}/${count} câu`} className="flex gap-1">
      {Array.from({ length: count }, (_, i) => (
        <Tooltip key={i}>
          <TooltipTrigger
            render={
              // Taller than its mark, so a finger can press it.
              <Button
                variant="ghost"
                className="group h-4 min-w-0 flex-1 rounded-full p-0 hover:bg-transparent dark:hover:bg-transparent"
                aria-label={`Câu ${i + 1}${done.has(i) ? ", đã gõ đúng" : ""}`}
                aria-current={i === position ? "true" : undefined}
                onMouseDown={keepFocus}
                onClick={() => onPick(i)}
              />
            }
          >
            <span
              className={cn(
                "h-1.5 w-full rounded-full transition-colors duration-200",
                done.has(i)
                  ? "bg-primary group-hover:bg-primary/80"
                  : i === position
                    ? "bg-foreground/40"
                    : "bg-foreground/10 group-hover:bg-foreground/25",
              )}
            />
          </TooltipTrigger>
          <TooltipContent>Câu {i + 1}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  );
}

/** Which line is shown, such as "3 / 21"; opens every line to go to, the ones typed right ticked. */
function LinePicker({
  count,
  position,
  done,
  onPick,
}: {
  count: number;
  position: number;
  done: ReadonlySet<number>;
  onPick: (position: number) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={<Button variant="ghost" size="lg" className="-mr-2 text-base tabular-nums" />}
        aria-label={`Câu ${position + 1} / ${count}, chọn câu khác`}
      >
        {position + 1} / {count}
        <ChevronDown aria-hidden />
      </PopoverTrigger>
      <PopoverContent align="end">
        <PopoverTitle>Chuyển tới câu</PopoverTitle>
        <ol className="grid max-h-64 grid-cols-5 gap-1.5 overflow-y-auto p-1">
          {Array.from({ length: count }, (_, i) => (
            <li key={i}>
              <Button
                variant={i === position ? "default" : "outline"}
                className="h-10 w-full gap-0.5 px-0 tabular-nums"
                aria-label={`Câu ${i + 1}${done.has(i) ? ", đã gõ đúng" : ""}`}
                aria-current={i === position ? "true" : undefined}
                onClick={() => {
                  setOpen(false);
                  onPick(i);
                }}
              >
                {i + 1}
                {done.has(i) && <Check aria-hidden className="size-3.5" />}
              </Button>
            </li>
          ))}
        </ol>
      </PopoverContent>
    </Popover>
  );
}
