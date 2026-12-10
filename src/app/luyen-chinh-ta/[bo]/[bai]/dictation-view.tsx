"use client";

import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Eye,
  Play,
  RotateCcw,
  TriangleAlert,
  Volume2,
} from "lucide-react";
import { playFeedback } from "@/components/feedback-sound";
import { isComposing, KeyHint, SessionHeader, type ShortcutGroup } from "@/components/lesson";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { DictationAnswer, DictationLineToStudy, DictationOutcome, OpenedDictationLesson } from "@/core";
import { gradeDictation, type DictationMistake } from "@/core/dictation-text";
import { cn } from "@/lib/utils";
import { MistakeFeedback } from "./mistake-feedback";
import { setDictationSetting, useDictationSetting } from "./dictation-settings";
import { ListeningSettings } from "./listening-settings";
import { useDictationKeys } from "./use-dictation-keys";
import { useLinePlayer } from "./use-line-player";
import { WholeLesson } from "./whole-lesson";

/** Từng câu, to do the lines one at a time, or Cả bài, to hear them all. */
type Tab = "tung-cau" | "ca-bai";

/** The keys, as in lessons on Words where they have the same; `?` is left to be typed. */
const SHORTCUTS: ShortcutGroup[] = [
  {
    keys: [
      { key: "Enter", does: "Kiểm tra, rồi sang câu tiếp" },
      { key: "Ctrl", does: "Nghe lại (nhấn rồi thả)" },
      { key: "Ctrl + [", does: "Câu trước" },
      { key: "Ctrl + ]", does: "Câu sau" },
      { key: "Esc", does: "Thoát bài" },
    ],
  },
];

/** Why the Learner's line did not pass, until they change it. */
type Problem =
  | { kind: "blank" }
  | {
      kind: "mistake";
      mistake: DictationMistake;
      /** What the mistake was found in. */
      typed: string;
      /** Whether the right words at the mistake show. */
      revealed: boolean;
    };

/** Leaves the focus, and so a phone's keyboard, in the box when a button beside it is pressed. */
function keepFocus(event: MouseEvent) {
  event.preventDefault();
}

/**
 * Lines of a Dictation Lesson, from the first one not done: the Learner
 * hears a line, types it whole and presses Enter to check it. Right shows
 * the line as written with its translation, and Enter goes on. Wrong keeps
 * what they typed, marks the first mistake and puts the cursor there,
 * without the right words unless they ask for them; skipping the line shows
 * it all. What they type in each line stays while they move between lines,
 * but not after they leave, and while they listen in Cả bài.
 */
export function DictationView({
  lesson,
  lines,
  modeName,
  exitNote,
  outcomes,
  notice,
  finishLabel,
  onAnswer,
  onFinish,
}: {
  lesson: OpenedDictationLesson;
  /** The lines of the lesson to do. */
  lines: DictationLineToStudy[];
  modeName: string;
  /** What becomes of what the Learner did if they leave. */
  exitNote: string;
  /** How each of the lines went; null for one not done. */
  outcomes: (DictationOutcome | null)[];
  /** Something to tell the Learner, above the line. */
  notice?: ReactNode;
  /** The button that calls `onFinish`. */
  finishLabel: string;
  /** Called with the index in `lines` of one typed right, or whose answer was just seen. */
  onAnswer: (index: number, answer: DictationAnswer) => void;
  /** Called when the Learner goes on with no line left to do. */
  onFinish: () => void;
}) {
  const [tab, setTab] = useState<Tab>("tung-cau");
  const [position, setPosition] = useState(() => Math.max(0, outcomes.indexOf(null)));
  /** What the Learner typed, by line. */
  const [typed, setTyped] = useState<Record<number, string>>({});
  /**
   * The lines that show in full: typed right, skipped, or done before. One
   * with only its answer seen has an outcome, but is still there to type.
   */
  const [done, setDone] = useState<ReadonlySet<number>>(
    () => new Set(outcomes.flatMap((outcome, i) => (outcome ? [i] : []))),
  );
  const [problem, setProblem] = useState<Problem | null>(null);
  /** Whether the whole line shows, for the Learner to type from. */
  const [wholeShown, setWholeShown] = useState(false);
  const revealNow = useDictationSetting("reveal-now");
  const { player, started, failed, listen, playNewLine, leaveLine, chooseAutoRepeats, onEnded, onError } =
    useLinePlayer();
  const input = useRef<HTMLTextAreaElement>(null);
  /** Where the cursor goes in the box once it shows what it should. */
  const caret = useRef<number | null>(null);

  const line = lines[position];
  const next = lines.at(position + 1);
  const text = typed[position] ?? "";
  const right = done.has(position);
  const sawAnswer = outcomes[position] === "answer-seen";
  const firstLeft = outcomes.indexOf(null);

  function pressPlay() {
    listen();
    input.current?.focus();
  }

  /** Shows a tab, with the other one's audio stopped: only one ever plays. */
  function showTab(to: Tab) {
    leaveLine();
    setTab(to);
  }

  function goTo(to: number) {
    if (to === position || !(to in lines)) return;
    // Done before, or on another device since, it shows in full.
    if (outcomes[to] && !typed[to]) setDone((before) => new Set(before).add(to));
    leaveLine();
    setPosition(to);
    setProblem(null);
    setWholeShown(false);
  }

  useDictationKeys({
    enabled: tab === "tung-cau",
    onEnter: checkOrGoOn,
    onListen: pressPlay,
    onPrevious: () => goTo(position - 1),
    onNext: () => goTo(position + 1),
  });

  // The cursor, once the box holds the text it was placed in.
  useLayoutEffect(() => {
    if (caret.current === null) return;
    input.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  });

  function setText(value: string) {
    setTyped({ ...typed, [position]: value });
    setProblem(null);
  }

  /** Goes on from a finished line: to the next one, back to one jumped over, or out. */
  function goOn() {
    if (firstLeft < 0) onFinish();
    else goTo(next ? position + 1 : firstLeft);
  }

  /** Counts the line as one the Learner saw the answer of. */
  function markAnswerSeen() {
    onAnswer(position, { outcome: "answer-seen" });
  }

  function reveal() {
    if (problem?.kind !== "mistake" || problem.revealed) return;
    markAnswerSeen();
    setProblem({ ...problem, revealed: true });
    input.current?.focus();
  }

  function showWhole() {
    markAnswerSeen();
    setWholeShown(true);
    input.current?.focus();
  }

  function skip() {
    markAnswerSeen();
    setProblem(null);
    setDone((before) => new Set(before).add(position));
    input.current?.focus();
  }

  /** Puts a Name Hint where the cursor is, as a word of its own. */
  function insertName(name: string) {
    const box = input.current;
    const start = box?.selectionStart ?? text.length;
    const end = box?.selectionEnd ?? text.length;
    const before = text.slice(0, start);
    const after = text.slice(end);
    const lead = /[\p{L}\p{N}]$/u.test(before) ? " " : "";
    const trail = /^[\p{L}\p{N}]/u.test(after) ? " " : "";
    caret.current = before.length + lead.length + name.length + trail.length;
    setText(before + lead + name + trail + after);
    box?.focus();
  }

  // A new line, once the player has its audio.
  const showNewLine = useEffectEvent(() => {
    playNewLine();
    input.current?.focus();
  });
  const shown = useRef(position);
  useEffect(() => {
    if (shown.current === position) return;
    shown.current = position;
    showNewLine();
  }, [position]);

  // Back on Từng câu, the box takes the keys again, Enter included.
  const shownTab = useRef(tab);
  useEffect(() => {
    if (shownTab.current === tab) return;
    shownTab.current = tab;
    if (tab === "tung-cau") input.current?.focus();
  }, [tab]);

  function check() {
    // Back from the Kiểm tra button, to fix the line or go on with Enter.
    input.current?.focus();
    const grade = gradeDictation(line, text);
    if (grade.right) {
      setProblem(null);
      setDone((before) => new Set(before).add(position));
      onAnswer(position, { outcome: "typed-right", typed: text });
      playFeedback("right");
    } else if (!text.trim()) setProblem({ kind: "blank" });
    else {
      if (revealNow) markAnswerSeen();
      setProblem({ kind: "mistake", mistake: grade.mistake, typed: text, revealed: revealNow });
      caret.current = grade.mistake.cursor;
      playFeedback("wrong");
    }
  }

  /** What Enter does. */
  function checkOrGoOn() {
    if (right) goOn();
    else check();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter") return;
    if (isComposing(event.nativeEvent)) return;
    event.preventDefault();
    if (event.repeat) return;
    checkOrGoOn();
  }

  return (
    <>
      <h1 className="sr-only">Luyện chính tả: {lesson.title}</h1>
      <SessionHeader
        backHref={`/luyen-chinh-ta/${lesson.collection.slug}`}
        exitLabel="Thoát bài chính tả"
        deckName={lesson.title}
        modeName={modeName}
        lessonUnderWay
        exitNote={exitNote}
        shortcuts={SHORTCUTS}
        aside={<LineCount count={lines.length} position={position} />}
      >
        <LinesDone
          outcomes={outcomes}
          position={position}
          onPick={(to) => {
            showTab("tung-cau");
            goTo(to);
          }}
        />
      </SessionHeader>
      {notice}

      {/* One player for every line: a phone lets it play by itself once a tap has played it. */}
      <audio ref={player} src={line.audio} preload="auto" onEnded={onEnded} onError={onError} />
      {next && <audio key={next.audio} src={next.audio} preload="auto" />}

      <Tabs value={tab} onValueChange={(to: Tab) => showTab(to)} className="flex-1 gap-4">
        <TabsList aria-label="Cách làm bài" className="w-full group-data-horizontal/tabs:h-11">
          <TabsTrigger value="tung-cau">Từng câu</TabsTrigger>
          <TabsTrigger value="ca-bai">Cả bài</TabsTrigger>
        </TabsList>

        <TabsContent value="ca-bai" className="text-base">
          <WholeLesson lines={lines} finished={done} />
        </TabsContent>

        <TabsContent value="tung-cau" className="flex flex-col gap-4 text-base">
          {/* Two halves, as the card of a Learn Session: what is heard, then what is written. */}
          <section
            data-typing-card
            aria-label={`Câu ${position + 1} trên ${lines.length}`}
            className={cn(
              "flex flex-1 flex-col overflow-hidden rounded-2xl bg-card ring-1 ring-foreground/10",
              right && "motion-safe:animate-answer-pop",
              problem?.kind === "mistake" && "motion-safe:animate-answer-shake",
            )}
          >
            <div className="flex flex-1 basis-0 flex-col items-center justify-center gap-3 px-5 py-6 sm:px-8 typing:flex-none typing:basis-auto typing:py-1">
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
              <ListeningSettings onAutoRepeats={chooseAutoRepeats} />
            </div>

            <div className="flex flex-1 basis-0 flex-col items-center justify-center gap-4 border-t px-5 py-6 text-center sm:px-8 typing:justify-start typing:py-4">
              <div className={cn("flex w-full flex-col items-center", right && "gap-1")}>
                {/* Right, the box steps back to what was typed, to hold against the line as written. */}
                <Label
                  htmlFor="cau-vua-nghe"
                  className={right && text ? "text-xs text-muted-foreground" : "sr-only"}
                >
                  {right ? "Bạn đã gõ" : "Gõ lại câu vừa nghe"}
                </Label>
                {!right && line.nameHints.length > 0 && (
                  <div role="group" aria-label="Gợi ý tên riêng" className="mb-3 flex flex-wrap justify-center gap-2">
                    {line.nameHints.map((name) => (
                      <Button
                        key={name}
                        variant="outline"
                        size="sm"
                        lang="en"
                        aria-label={`Chèn tên ${name}`}
                        onMouseDown={keepFocus}
                        onClick={() => insertName(name)}
                      >
                        {name}
                      </Button>
                    ))}
                  </div>
                )}
                <Textarea
                  ref={input}
                  id="cau-vua-nghe"
                  lang="en"
                  rows={1}
                  placeholder="Gõ lại câu bạn nghe được"
                  value={text}
                  // One line of speech: a pasted or composed line break is a space.
                  onChange={(event) => setText(event.target.value.replace(/\n/g, " "))}
                  onKeyDown={onKeyDown}
                  readOnly={right}
                  aria-invalid={problem?.kind === "mistake" || undefined}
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
                      ? // Done before, or skipped with nothing typed, it only takes Enter.
                        text
                        ? "py-0 text-base text-muted-foreground md:text-base"
                        : "sr-only"
                      : "border-b-2 border-input pt-0 pb-2 text-xl font-medium placeholder:font-normal focus-visible:border-primary aria-invalid:border-destructive sm:text-2xl md:text-2xl",
                  )}
                />
              </div>

              <div id="ket-qua" aria-live="polite" className="flex min-h-6 max-w-xl flex-col items-center gap-2">
                {problem?.kind === "blank" && (
                  <p className="text-muted-foreground">Bạn chưa gõ gì. Hãy nghe rồi gõ lại câu.</p>
                )}
                {problem?.kind === "mistake" && (
                  <MistakeFeedback
                    mistake={problem.mistake}
                    typed={problem.typed}
                    english={line.english}
                    revealed={problem.revealed}
                  />
                )}
                {!right && wholeShown && (
                  <p className="text-balance">
                    <span className="text-sm text-muted-foreground">Cả câu: </span>
                    <span lang="en" className="font-medium">
                      {line.english}
                    </span>
                  </p>
                )}
                {right && (
                  <>
                    {sawAnswer ? (
                      <p className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
                        <Eye aria-hidden className="size-4 shrink-0" />
                        Đã xem đáp án
                      </p>
                    ) : (
                      <p className="flex items-center gap-1.5 text-sm font-medium text-primary">
                        <CircleCheck aria-hidden className="size-4 shrink-0" />
                        Đúng rồi!
                      </p>
                    )}
                    <p lang="en" className="text-xl font-semibold tracking-tight text-balance sm:text-2xl">
                      {line.english}
                    </p>
                    <p className="text-muted-foreground text-balance">{line.vietnamese}</p>
                  </>
                )}
              </div>

              {!right && (
                <AnswerControls
                  canReveal={problem?.kind === "mistake" && !problem.revealed}
                  wholeShown={wholeShown}
                  revealNow={revealNow}
                  onReveal={reveal}
                  onRevealNow={(on) => {
                    setDictationSetting("reveal-now", on);
                    if (on) reveal();
                  }}
                  onShowWhole={showWhole}
                  onSkip={skip}
                />
              )}
            </div>
          </section>

          {/* Within reach of a thumb, and in sight over a phone's keyboard. */}
          <div className="sticky bottom-0 -mx-4 -mb-6 flex gap-2 bg-background/95 px-4 pt-2 pb-4 backdrop-blur-sm sm:-mx-6 sm:px-6">
            <Button
              variant="outline"
              className="size-12 bg-card hover:bg-muted dark:bg-card"
              aria-label="Câu trước"
              aria-keyshortcuts="Control+["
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
            ) : (
              <Button className="h-12 flex-1 text-base" onMouseDown={keepFocus} onClick={goOn}>
                {firstLeft < 0 ? finishLabel : next ? "Câu tiếp theo" : "Đến câu chưa làm"}
                <KeyHint>Enter</KeyHint>
              </Button>
            )}
            <Button
              variant="outline"
              className="size-12 bg-card hover:bg-muted dark:bg-card"
              aria-label="Câu sau"
              aria-keyshortcuts="Control+]"
              disabled={!next}
              onMouseDown={keepFocus}
              onClick={() => goTo(position + 1)}
            >
              <ChevronRight />
            </Button>
          </div>
        </TabsContent>
      </Tabs>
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
      <span className="flex items-center gap-1">
        {started ? "Nghe lại" : "Nghe câu này"}
        <KeyHint>Ctrl</KeyHint>
      </span>
    </Button>
  );
}

/** What a mark says of its line to screen readers. */
const OUTCOME_LABELS: Record<DictationOutcome, string> = {
  "typed-right": ", tự gõ đúng",
  "answer-seen": ", đã xem đáp án",
};

/**
 * A mark for each line: filled once typed right, paler with the answer
 * seen, and darker for the one shown. Pressing a mark goes to its line.
 */
function LinesDone({
  outcomes,
  position,
  onPick,
}: {
  outcomes: (DictationOutcome | null)[];
  position: number;
  onPick: (position: number) => void;
}) {
  const typedRight = outcomes.filter((outcome) => outcome === "typed-right").length;
  return (
    <div
      role="group"
      aria-label={`Các câu, tự gõ đúng ${typedRight}/${outcomes.length} câu`}
      className="flex gap-1"
    >
      {outcomes.map((outcome, i) => (
        <Tooltip key={i}>
          <TooltipTrigger
            render={
              // Taller than its mark, so a finger can press it.
              <Button
                variant="ghost"
                className="group h-4 min-w-0 flex-1 rounded-full p-0 hover:bg-transparent dark:hover:bg-transparent"
                aria-label={`Câu ${i + 1}${outcome ? OUTCOME_LABELS[outcome] : ""}`}
                aria-current={i === position ? "true" : undefined}
                onMouseDown={keepFocus}
                onClick={() => onPick(i)}
              />
            }
          >
            <span
              className={cn(
                "h-1.5 w-full rounded-full transition-colors duration-200",
                outcome === "typed-right"
                  ? "bg-primary group-hover:bg-primary/80"
                  : outcome === "answer-seen"
                    ? "bg-primary/40 group-hover:bg-primary/30"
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

/**
 * Which line is shown, such as "3 / 21". The marks below go to the others;
 * a screen reader hears it from the card's name.
 */
function LineCount({ count, position }: { count: number; position: number }) {
  return (
    <p aria-hidden className="text-base font-medium tabular-nums">
      {position + 1} / {count}
    </p>
  );
}

/**
 * Help with a line not yet finished: the right words at the mistake, the
 * whole line, or skipping it, each counting it as a line whose answer was
 * seen; and whether a mistake shows its right words at once.
 */
function AnswerControls({
  canReveal,
  wholeShown,
  revealNow,
  onReveal,
  onRevealNow,
  onShowWhole,
  onSkip,
}: {
  canReveal: boolean;
  wholeShown: boolean;
  revealNow: boolean;
  onReveal: () => void;
  onRevealNow: (on: boolean) => void;
  onShowWhole: () => void;
  onSkip: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-2 text-sm">
      {canReveal && (
        <Button variant="ghost" size="sm" onMouseDown={keepFocus} onClick={onReveal}>
          Hiện đáp án
        </Button>
      )}
      {!wholeShown && (
        <Button variant="ghost" size="sm" onMouseDown={keepFocus} onClick={onShowWhole}>
          Hiện cả câu
        </Button>
      )}
      <Button variant="ghost" size="sm" onMouseDown={keepFocus} onClick={onSkip}>
        Bỏ qua câu
      </Button>
      <Label className="ml-2 gap-2 font-normal text-muted-foreground">
        <Switch size="sm" checked={revealNow} onCheckedChange={onRevealNow} />
        Hiện đáp án ngay
      </Label>
    </div>
  );
}
