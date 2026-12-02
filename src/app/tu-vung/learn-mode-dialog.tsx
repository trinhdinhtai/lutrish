"use client";

import Link from "next/link";
import { useLayoutEffect, useState, type ReactNode } from "react";
import { ChevronRight, GraduationCap, Zap } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const option =
  "group flex items-start gap-3 rounded-xl p-4 outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50";

/** The default way to learn stands out: tinted, with a filled icon. */
const defaultOption = `${option} bg-primary/5 ring-2 ring-primary/50 hover:bg-primary/10`;
const otherOption = `${option} ring-1 ring-foreground/10 hover:bg-muted/60 hover:ring-primary/30`;

/**
 * A Curated Deck as something to click: it opens a dialog to choose how to
 * learn its new Words, Nạp sâu ghi nhớ or Nạp nhanh với Flashcard.
 */
export function LearnModeDialog({
  topicName,
  learnHref,
  className,
  children,
}: {
  topicName: string;
  /** The Deck's Learn Session page. */
  learnHref: string;
  /** Classes of the clickable Deck. */
  className?: string;
  /** What the Deck shows before it is clicked. */
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  // Next keeps a page's state when the Learner leaves it, so a dialog left
  // open by choosing a way to learn would be open again on Back. Closing
  // it as the page is hidden avoids that.
  useLayoutEffect(() => () => setOpen(false), []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger className={className}>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{topicName}</DialogTitle>
          <DialogDescription>Chọn kiểu học từ mới cho chủ đề này.</DialogDescription>
        </DialogHeader>
        <ul className="flex flex-col gap-3">
          <li>
            <Link href={learnHref} className={defaultOption}>
              <span
                aria-hidden
                className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground"
              >
                <GraduationCap className="size-4" />
              </span>
              <span className="flex flex-1 flex-col gap-1">
                <span className="font-medium">Nạp sâu ghi nhớ</span>
                <span className="text-sm text-muted-foreground">
                  Học kỹ từng từ qua làm quen, quiz, quiz ngược và viết lại.
                </span>
              </span>
              <ChevronRight aria-hidden className="mt-2 size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
          <li>
            <Link href={`${learnHref}?mode=nhanh`} className={otherOption}>
              <span
                aria-hidden
                className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"
              >
                <Zap className="size-4" />
              </span>
              <span className="flex flex-1 flex-col gap-1">
                <span className="font-medium">Nạp nhanh với Flashcard</span>
                <span className="text-sm text-muted-foreground">
                  Chỉ lật thẻ và tự chấm, đi qua nhiều từ nhanh hơn.
                </span>
              </span>
              <ChevronRight aria-hidden className="mt-2 size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        </ul>
      </DialogContent>
    </Dialog>
  );
}
