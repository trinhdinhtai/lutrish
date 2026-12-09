"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import { buttonVariants } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { DECK_SIDEBAR_COOKIE } from "@/app/tu-vung/deck-sidebar-cookie";

/** A Curated Deck of the level, as the sidebar lists it. */
export type SidebarDeck = {
  slug: string;
  name: string;
  /** Whether every Word of it is learned. */
  done: boolean;
  /** Where picking it goes: its Learn Session, or Luyện lại once learned. */
  href: string;
};

const WIDE = "(min-width: 80rem)";

function subscribeWide(onChange: () => void) {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Whether the screen has room for the sidebar beside the session (xl). */
function useWide() {
  return useSyncExternalStore(
    subscribeWide,
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

/**
 * A panel and a chevron, after lucide's PanelLeftOpen and PanelLeftClose: the
 * chevron points the way the panel will move and turns about as it opens or
 * closes, the frame staying put, so the two states read as one icon. `side`
 * is the edge the panel comes from: the left for the sidebar, the bottom for
 * the sheet, where the whole icon is turned.
 */
function ToggleIcon({ open, side }: { open: boolean; side: "left" | "bottom" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={cn("size-4", side === "bottom" && "-rotate-90")}
    >
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M9 3v18" />
      <path
        d="m13.5 9 3 3-3 3"
        className={cn(
          "origin-center transition-[rotate] duration-300 ease-[cubic-bezier(0.2,0,0,1)] [transform-box:fill-box] motion-reduce:transition-none",
          open && "rotate-180",
        )}
      />
    </svg>
  );
}

/**
 * The other Curated Decks of the level, beside a Learn Session. On a wide
 * screen, a sidebar in the margin that slides away to a thin edge and back,
 * after chanhdai.com's, and remembers whether it is shown. On a narrower one,
 * a sheet that rises from the bottom when the header's button is pressed.
 */
export function DeckSidebar({
  levelName,
  decks,
  currentSlug,
  defaultWideOpen,
}: {
  /** The level the Decks are of, such as "B1" or "550–784". */
  levelName: string;
  decks: SidebarDeck[];
  currentSlug: string;
  /** Whether it is shown on a wide screen, as the Learner last left it. */
  defaultWideOpen: boolean;
}) {
  const wide = useWide();
  const [wideOpen, setWideOpen] = useState(defaultWideOpen);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sidebarList, sidebarFade] = useEdgeFade();
  // The sheet opens on the Deck being learned, which may be far down the level.
  const [sheetList, sheetFade] = useEdgeFade((scroller) => {
    const current = scroller.querySelector<HTMLElement>("[aria-current=page]");
    if (current) scroller.scrollTop = current.offsetTop - scroller.clientHeight / 2;
  });
  const label = wideOpen ? "Ẩn danh sách bộ từ" : "Hiện danh sách bộ từ";

  function toggle() {
    const next = !wideOpen;
    setWideOpen(next);
    const value = next ? "mo" : "dong";
    document.cookie = `${DECK_SIDEBAR_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax`;
    // For the skeleton of the next Learn Session this visit.
    document.documentElement.setAttribute(`data-${DECK_SIDEBAR_COOKIE}`, value);
  }

  return (
    <>
      <button
        type="button"
        aria-label="Danh sách bộ từ"
        aria-haspopup="dialog"
        onClick={() => setSheetOpen(true)}
        className={buttonVariants({ variant: "ghost", size: "icon-lg", className: "shrink-0 xl:hidden" })}
      >
        <ToggleIcon open={sheetOpen} side="bottom" />
      </button>
      {/* Left open as the screen widens, the sheet gives way to the sidebar. */}
      <Drawer open={sheetOpen && !wide} onOpenChange={setSheetOpen} showSwipeHandle>
        <DrawerContent>
          {/* Flush left with the ruler below, not centred. */}
          <DrawerHeader className="mx-auto w-full max-w-lg px-6 group-data-[swipe-axis=y]/drawer-popup:text-left">
            <DrawerTitle>Bộ từ</DrawerTitle>
            <DrawerDescription>Trình độ {levelName}</DrawerDescription>
          </DrawerHeader>
          <div
            ref={sheetList}
            className="relative min-h-0 grow overflow-y-auto overscroll-contain pb-[max(1rem,env(safe-area-inset-bottom))] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            style={sheetFade}
          >
            <DeckRuler
              decks={decks}
              currentSlug={currentSlug}
              touch
              onPick={() => setSheetOpen(false)}
              className="mx-auto max-w-lg px-6 py-6"
            />
          </div>
        </DrawerContent>
      </Drawer>

      <div className="fixed top-3 left-4 isolate z-40 flex flex-col [--sidebar-radius:var(--radius-xl)] [--sidebar-width:--spacing(60)] max-xl:hidden">
        <nav
          id="deck-sidebar"
          aria-label={`Bộ từ trình độ ${levelName}`}
          className={cn(
            "relative flex h-[calc(100svh-(--spacing(6)))] w-(--sidebar-width) flex-col rounded-(--sidebar-radius) border bg-background",
            "transition-[translate] duration-350 ease-[cubic-bezier(0.24,0.88,0.28,0.92)] motion-reduce:transition-none",
            // A 1px edge stays to show where it went.
            !wideOpen && "-translate-x-[calc(var(--sidebar-width)-1px)]",
          )}
        >
          <div
            ref={sidebarList}
            inert={!wideOpen}
            className={cn(
              "grow overflow-x-clip overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
              // Put away, the panel still shows a strip at the screen's edge: the list fades out
              // so no name peeks through it, and back in as the panel returns.
              "transition-opacity duration-200 ease-out motion-reduce:transition-none",
              wideOpen ? "opacity-100 delay-100" : "opacity-0",
            )}
            style={sidebarFade}
          >
            <DeckRuler decks={decks} currentSlug={currentSlug} className="py-5.25 pr-0.5 pl-3" />
          </div>
          <Tooltip>
            <TooltipTrigger
              render={
                <button
                  type="button"
                  aria-label={label}
                  aria-expanded={wideOpen}
                  aria-controls="deck-sidebar"
                  onClick={toggle}
                  className={cn(
                    // Straddles the right edge halfway down, so it rides along as the sidebar slides
                    // and is left by itself at the screen's edge once it is put away.
                    "absolute top-1/2 left-full z-10 grid size-7 -translate-1/2 place-items-center rounded-lg bg-background text-foreground inset-ring-1 inset-ring-border outline-none transition-all duration-150 hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98]",
                  )}
                />
              }
            >
              <ToggleIcon open={wideOpen} side="left" />
            </TooltipTrigger>
            <TooltipContent side="right">{label}</TooltipContent>
          </Tooltip>
        </nav>
      </div>
    </>
  );
}

const FADE = "min(12%, 2.5rem)";

/**
 * Fades a scrolling list's ends, each only while more of the list is hidden
 * past it, so rows at rest are never dimmed. Give the list's element to the
 * returned ref; `onMount` runs once it has one, before the first fade.
 */
function useEdgeFade(onMount?: (scroller: HTMLElement) => void) {
  const [scroller, setScroller] = useState<HTMLElement | null>(null);
  const [edges, setEdges] = useState({ top: false, bottom: false });

  useEffect(() => {
    if (!scroller) return;
    onMount?.(scroller);
    function measure() {
      if (!scroller) return;
      const { scrollTop, clientHeight, scrollHeight } = scroller;
      setEdges({ top: scrollTop > 1, bottom: scrollTop + clientHeight < scrollHeight - 1 });
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(scroller);
    if (scroller.firstElementChild) observer.observe(scroller.firstElementChild);
    scroller.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      scroller.removeEventListener("scroll", measure);
    };
    // onMount is for the first time only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scroller]);

  const style: CSSProperties =
    edges.top || edges.bottom
      ? {
          maskImage: `linear-gradient(transparent, #000 ${edges.top ? FADE : "0px"}, #000 calc(100% - ${edges.bottom ? FADE : "0px"}), transparent)`,
        }
      : {};
  return [setScroller, style] as const;
}

/**
 * The Decks as a ruler: a line each, longer for the one being learned, with
 * two ticks between. `touch` spaces the rows out for a finger.
 */
function DeckRuler({
  decks,
  currentSlug,
  touch = false,
  onPick,
  className,
}: {
  decks: SidebarDeck[];
  currentSlug: string;
  touch?: boolean;
  onPick?: () => void;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col", touch ? "gap-4" : "gap-2", className)}>
      {decks.map((deck, i) => {
        const current = deck.slug === currentSlug;
        return (
          <div key={deck.slug} className="contents">
            <Link
              href={deck.href}
              aria-current={current ? "page" : undefined}
              onClick={onPick}
              className={cn(
                "group relative flex h-px items-center gap-3 outline-none after:absolute after:top-1/2 after:left-0 after:size-full after:-translate-y-1/2 after:rounded-md focus-visible:after:ring-2 focus-visible:after:ring-ring/50",
                touch ? "after:p-5" : "after:p-3.5",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "block h-px shrink-0 bg-foreground/20 transition-[background-color,width] duration-200 ease-out group-hover:bg-foreground group-aria-[current=page]:bg-foreground",
                  current ? "w-10" : "w-6",
                )}
              />
              <span
                className={cn(
                  "min-w-0 truncate whitespace-nowrap text-muted-foreground transition-[color] ease-out group-hover:text-foreground group-aria-[current=page]:font-medium group-aria-[current=page]:text-foreground",
                  touch ? "text-base" : "text-sm",
                )}
              >
                {deck.name}
              </span>
              {deck.done && (
                <>
                  <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-primary" />
                  <span className="sr-only">, đã học hết</span>
                </>
              )}
            </Link>
            {i < decks.length - 1 && (
              <>
                <span aria-hidden className="block h-px w-6 bg-foreground/20" />
                <span aria-hidden className="block h-px w-6 bg-foreground/20" />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
