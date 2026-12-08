"use client";

import { useState, useTransition } from "react";
import { Check, Clock, UserCheck, UserPlus } from "lucide-react";
import type { RelationshipStatus } from "@/core/friendship";
import { Button } from "@/components/ui/button";
import {
  acceptFriendRequestAction,
  sendFriendRequestAction,
} from "@/app/(khung)/ban-be/actions";

/**
 * What the Learner looking can do about another Learner, by their
 * Relationship Status: Kết bạn, Chấp nhận, or a button that only says
 * where things stand (Đã gửi lời mời, Bạn bè).
 */
export function RelationshipButton({
  learnerId,
  name,
  status,
  size = "default",
}: {
  learnerId: string;
  /** The other Learner's name, for screen readers. */
  name: string;
  status: RelationshipStatus;
  size?: "default" | "sm";
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(action: (id: string) => Promise<{ error: string | null }>) {
    setError(null);
    startTransition(async () => {
      const result = await action(learnerId);
      setError(result.error);
    });
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      {status === "none" && (
        <Button
          size={size}
          disabled={pending}
          onClick={() => run(sendFriendRequestAction)}
          aria-label={`Kết bạn với ${name}`}
        >
          <UserPlus aria-hidden />
          {pending ? "Đang gửi…" : "Kết bạn"}
        </Button>
      )}
      {status === "received" && (
        <Button
          size={size}
          disabled={pending}
          onClick={() => run(acceptFriendRequestAction)}
          aria-label={`Chấp nhận lời mời của ${name}`}
        >
          <Check aria-hidden />
          {pending ? "Đang chấp nhận…" : "Chấp nhận"}
        </Button>
      )}
      {/* Withdrawing and unfriending come with their own tickets. */}
      {status === "sent" && (
        <Button size={size} variant="outline" aria-disabled className="pointer-events-none">
          <Clock aria-hidden />
          Đã gửi lời mời
        </Button>
      )}
      {status === "friends" && (
        <Button size={size} variant="secondary" aria-disabled className="pointer-events-none">
          <UserCheck aria-hidden />
          Bạn bè
        </Button>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
