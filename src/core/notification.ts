import { desc, eq } from "drizzle-orm";
import * as schema from "@/db/schema";
import type { CoreDeps, Db } from ".";
import { learnerDisplayName } from "./learner-name";

export type NotificationType = (typeof schema.notification.$inferSelect)["type"];

/** A Notification as its recipient sees it. */
export type Notification = {
  id: string;
  type: NotificationType;
  /** The other Learner it is about, never by email; null when none. */
  learner: { learnerId: string; name: string; image: null | string } | null;
  createdAt: Date;
  read: boolean;
};

/** Tells `recipientId` that `senderId` sent them a Friend Request. */
export async function notifyFriendRequest(
  db: Db,
  senderId: string,
  recipientId: string,
  at: Date,
): Promise<void> {
  await db.insert(schema.notification).values({
    recipientId,
    type: "friend_request",
    learnerId: senderId,
    friendRequestSenderId: senderId,
    createdAt: at,
  });
}

/** Tells `senderId` that `accepterId` accepted their Friend Request. */
export async function notifyFriendRequestAccepted(
  db: Db,
  accepterId: string,
  senderId: string,
  at: Date,
): Promise<void> {
  await db.insert(schema.notification).values({
    recipientId: senderId,
    type: "friend_request_accepted",
    learnerId: accepterId,
    createdAt: at,
  });
}

export function notifications({ db }: CoreDeps) {
  return {
    /** `learnerId`'s Notifications, newest first. */
    async notifications(learnerId: string): Promise<Notification[]> {
      const rows = await db
        .select({
          id: schema.notification.id,
          type: schema.notification.type,
          learnerId: schema.learner.id,
          name: schema.user.name,
          image: schema.user.image,
          createdAt: schema.notification.createdAt,
          readAt: schema.notification.readAt,
        })
        .from(schema.notification)
        .leftJoin(schema.learner, eq(schema.learner.id, schema.notification.learnerId))
        .leftJoin(schema.user, eq(schema.user.id, schema.learner.userId))
        .where(eq(schema.notification.recipientId, learnerId))
        .orderBy(desc(schema.notification.createdAt), desc(schema.notification.id));
      return rows.map((row) => ({
        id: row.id,
        type: row.type,
        learner:
          row.learnerId === null
            ? null
            : {
                learnerId: row.learnerId,
                name: learnerDisplayName(row.name ?? ""),
                image: row.image,
              },
        createdAt: row.createdAt,
        read: row.readAt !== null,
      }));
    },
  };
}
