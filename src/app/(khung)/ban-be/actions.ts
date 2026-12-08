"use server";

import { refresh } from "next/cache";
import {
  FriendRequestNotFoundError,
  LearnerNotFoundError,
  SelfFriendRequestError,
} from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

export type FriendActionResult = { error: string | null };

/** Sends the signed-in Learner's Friend Request to `learnerId`. */
export async function sendFriendRequestAction(learnerId: string): Promise<FriendActionResult> {
  const { learner } = await requireLearner();
  return friendAction(() => core.sendFriendRequest(learner.id, learnerId));
}

/** Accepts the Friend Request `learnerId` sent the signed-in Learner. */
export async function acceptFriendRequestAction(learnerId: string): Promise<FriendActionResult> {
  const { learner } = await requireLearner();
  return friendAction(() => core.acceptFriendRequest(learner.id, learnerId));
}

/**
 * Runs a change to the Learner's friends, then refreshes the page so its
 * lists and counts show it. A change that cannot be made gives the reason
 * in Vietnamese.
 */
async function friendAction(change: () => Promise<unknown>): Promise<FriendActionResult> {
  let error: string | null = null;
  try {
    await change();
  } catch (e) {
    if (e instanceof FriendRequestNotFoundError) error = "Lời mời này không còn nữa.";
    else if (e instanceof LearnerNotFoundError) error = "Không tìm thấy người học này.";
    else if (e instanceof SelfFriendRequestError) error = "Bạn không thể tự kết bạn với mình.";
    else throw e;
  }
  refresh();
  return { error };
}
