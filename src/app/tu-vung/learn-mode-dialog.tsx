"use client";

import Link from "next/link";
import type { ReactNode } from "react";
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
  "group flex items-start gap-3 rounded-xl p-4 ring-1 ring-foreground/10 outline-none transition-colors hover:bg-muted/60 hover:ring-primary/30 focus-visible:ring-3 focus-visible:ring-ring/50";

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
  return (
    <Dialog>
      <DialogTrigger className={className}>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{topicName}</DialogTitle>
          <DialogDescription>Chọn kiểu học từ mới cho chủ đề này.</DialogDescription>
        </DialogHeader>
        <ul className="flex flex-col gap-3">
          <li>
            <Link href={learnHref} className={option}>
              <GraduationCap aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
              <span className="flex flex-1 flex-col gap-1">
                <span className="font-medium">
                  Nạp sâu ghi nhớ{" "}
                  <span className="text-sm font-normal text-muted-foreground">(mặc định)</span>
                </span>
                <span className="text-sm text-muted-foreground">
                  Học kỹ từng từ qua chép lại, quiz, quiz ngược và viết lại.
                </span>
              </span>
              <ChevronRight aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
          <li>
            <Link href={`${learnHref}?mode=nhanh`} className={option}>
              <Zap aria-hidden className="mt-0.5 size-5 shrink-0 text-primary" />
              <span className="flex flex-1 flex-col gap-1">
                <span className="font-medium">Nạp nhanh với Flashcard</span>
                <span className="text-sm text-muted-foreground">
                  Chỉ lật thẻ và tự chấm, đi qua nhiều từ nhanh hơn.
                </span>
              </span>
              <ChevronRight aria-hidden className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            </Link>
          </li>
        </ul>
      </DialogContent>
    </Dialog>
  );
}
