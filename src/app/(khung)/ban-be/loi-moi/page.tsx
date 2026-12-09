import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { MailOpen } from "lucide-react";
import { profilePath } from "@/app/nguoi-hoc/profile-path";
import { LearnerAvatar } from "@/components/learner-avatar";
import { PageSkeleton } from "@/components/loading";
import { RelationshipButton } from "@/components/relationship-button";
import { timeAgo } from "@/lib/time-ago";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

export const metadata: Metadata = { title: "Lời mời kết bạn · Lutrish" };

/** The Lời mời tab: the Friend Requests waiting for the Learner, newest first. */
export default function FriendRequestsPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <RequestList />
    </Suspense>
  );
}

async function RequestList() {
  const { learner } = await requireLearner();
  const requests = await core.incomingFriendRequests(learner.id);

  if (requests.length === 0) {
    return (
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <MailOpen aria-hidden />
          </EmptyMedia>
          <EmptyTitle>Không có lời mời nào</EmptyTitle>
          <EmptyDescription>Lời mời kết bạn gửi tới bạn sẽ hiện ở đây.</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  const now = new Date();
  return (
    <ul className="flex flex-col divide-y rounded-xl bg-card ring-1 ring-foreground/10">
      {requests.map((request) => (
        <li key={request.learnerId} className="flex items-center gap-3 px-4 py-3">
          <Link
            href={profilePath(request.learnerId)}
            className="flex min-w-0 flex-1 items-center gap-3 rounded-lg outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <LearnerAvatar name={request.name} image={request.image} />
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-medium hover:underline">{request.name}</span>
              <time
                dateTime={request.sentAt.toISOString()}
                className="text-sm text-muted-foreground"
              >
                {timeAgo(request.sentAt, now)}
              </time>
            </span>
          </Link>
          <RelationshipButton
            learnerId={request.learnerId}
            name={request.name}
            status="received"
            size="sm"
          />
        </li>
      ))}
    </ul>
  );
}
