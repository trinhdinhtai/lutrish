"use client";

import { useState, useTransition } from "react";
import { UserMinus } from "lucide-react";
import { removeFriendAction } from "@/app/(khung)/ban-be/actions";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

/**
 * Huỷ kết bạn: ends the Learner's Friendship with `learnerId` once they
 * confirm it in a dialog. The friend is not told.
 */
export function UnfriendButton({
  learnerId,
  name,
  size = "default",
}: {
  learnerId: string;
  /** The friend's name, as the dialog and screen readers say it. */
  name: string;
  size?: "default" | "sm";
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (!next) setError(null);
      }}
    >
      <AlertDialogTrigger
        render={<Button size={size} variant="outline" aria-label={`Huỷ kết bạn với ${name}`} />}
      >
        <UserMinus aria-hidden />
        Huỷ kết bạn
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Huỷ kết bạn với {name}?</AlertDialogTitle>
          <AlertDialogDescription>
            Hai bạn sẽ không còn là bạn bè. {name} sẽ không được báo, và hai bạn có thể
            kết bạn lại bất cứ lúc nào.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Thôi</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={pending}
            onClick={() =>
              startTransition(async () => {
                const result = await removeFriendAction(learnerId);
                setError(result.error);
                if (!result.error) setOpen(false);
              })
            }
          >
            {pending ? "Đang huỷ…" : "Huỷ kết bạn"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
