"use client";

import { useTransition } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Direction } from "@/core";
import { redoPassageAction } from "../../actions";

/** Starts the Passage over from its first Sentence. */
export function RedoButton({
  passageId,
  direction,
}: {
  passageId: string;
  direction: Direction;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      variant="outline"
      className="h-11"
      disabled={pending}
      onClick={() => startTransition(() => redoPassageAction(passageId, direction))}
    >
      <RotateCcw />
      Làm lại
    </Button>
  );
}
