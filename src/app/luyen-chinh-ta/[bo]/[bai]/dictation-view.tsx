"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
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
  X,
} from "lucide-react";
import { LanguageLines } from "@/components/language-lines";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import type { OpenedDictationLesson } from "@/core";
import { isDictationRight } from "@/core/dictation-text";
import { cn } from "@/lib/utils";

/** Why the Learner's line did not pass, until they change it. */
type Problem = "blank" | "wrong";

const PROBLEMS: Record<Problem, string> = {
  blank: "Bạn chưa gõ gì. Hãy nghe rồi gõ lại câu.",
  wrong: "Chưa đúng. Hãy nghe lại rồi sửa tiếp.",
};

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
    } else setProblem("wrong");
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
      <header className="flex items-center gap-2">
        <Link
          href={listHref}
          aria-label="Thoát bài chính tả"
          className={buttonVariants({ variant: "ghost", size: "icon-lg", className: "-ml-2 shrink-0" })}
        >
          <X />
        </Link>
        <div className="flex min-w-0 flex-1 flex-col">
          <h1 className="truncate font-medium">{lesson.title}</h1>
          <p className="truncate text-sm text-muted-foreground">{collection.name}</p>
        </div>
      </header>

      {/* One player for every line: a phone lets it play by itself once a tap has played it. */}
      <audio ref={player} src={line.audio} preload="auto" onError={() => setFailed(true)} />
      {next && <audio key={next.audio} src={next.audio} preload="auto" />}

      <section
        aria-label={`Câu ${position + 1} trên ${lines.length}`}
        className="flex flex-col gap-4 rounded-2xl bg-card p-4 ring-1 ring-foreground/10 sm:p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <Button variant="ghost" size="icon-lg" aria-label="Câu trước" disabled={position === 0} onClick={() => goTo(position - 1)}>
            <ChevronLeft />
          </Button>
          <LinePicker count={lines.length} position={position} done={done} onPick={goTo} />
          <Button variant="ghost" size="icon-lg" aria-label="Câu sau" disabled={!next} onClick={() => goTo(position + 1)}>
            <ChevronRight />
          </Button>
        </div>

        {failed ? (
          <Alert variant="destructive">
            <TriangleAlert aria-hidden />
            <AlertTitle>Không tải được âm thanh của câu này</AlertTitle>
            <AlertDescription>Hãy kiểm tra kết nối mạng rồi thử lại.</AlertDescription>
            <Button variant="outline" className="col-start-2 mt-2 justify-self-start text-foreground" onClick={pressPlay}>
              <RotateCcw aria-hidden />
              Thử lại
            </Button>
          </Alert>
        ) : (
          <Button
            variant={started ? "outline" : "default"}
            size="lg"
            className="h-12 text-base"
            onClick={pressPlay}
          >
            {started ? <RotateCcw aria-hidden /> : <Play aria-hidden />}
            {started ? "Nghe lại từ đầu" : "Nghe câu này"}
          </Button>
        )}

        <div className="flex flex-col gap-2">
          <Label htmlFor="cau-vua-nghe">Gõ lại câu vừa nghe</Label>
          <Textarea
            ref={input}
            id="cau-vua-nghe"
            lang="en"
            rows={2}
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
            className="md:text-base"
          />
        </div>

        <div id="ket-qua" aria-live="polite" className="flex flex-col gap-3 empty:hidden">
          {problem && (
            <p className={cn("flex items-center gap-2", problem === "wrong" && "text-destructive")}>
              {problem === "wrong" && <CircleX aria-hidden className="size-5 shrink-0" />}
              {PROBLEMS[problem]}
            </p>
          )}
          {right && (
            <>
              <p className="flex items-center gap-2 font-medium">
                <CircleCheck aria-hidden className="size-5 shrink-0 text-primary" />
                Đúng rồi!
              </p>
              <LanguageLines
                className="rounded-xl bg-muted/50 p-3"
                lines={[
                  { lang: "en", text: line.english, className: "font-medium" },
                  { lang: "vi", text: line.vietnamese },
                ]}
              />
            </>
          )}
        </div>

        {!right ? (
          // Until the first listen, that is the one amber button.
          <Button
            variant={started ? "default" : "outline"}
            size="lg"
            className="h-12 text-base"
            onClick={check}
          >
            Kiểm tra
          </Button>
        ) : next ? (
          <Button size="lg" className="h-12 text-base" onClick={() => goTo(position + 1)}>
            Câu tiếp theo
          </Button>
        ) : (
          <Link href={listHref} className={buttonVariants({ size: "lg", className: "h-12 text-base" })}>
            Chọn bài khác
          </Link>
        )}
      </section>
    </>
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
        render={<Button variant="ghost" size="lg" className="tabular-nums" />}
        aria-label={`Câu ${position + 1} / ${count}, chọn câu khác`}
      >
        {position + 1} / {count}
        <ChevronDown aria-hidden />
      </PopoverTrigger>
      <PopoverContent>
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
