"use server";

import { refresh } from "next/cache";
import { RATINGS, type Rating } from "@/core";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

export async function rateAction(wordId: string, rating: Rating) {
  const { learner } = await requireLearner();
  if (typeof wordId !== "string" || !(RATINGS as readonly string[]).includes(rating)) {
    throw new Error("Invalid Rating");
  }

  await core.rate(learner.id, wordId, rating);
  refresh();
}

export async function undoAction() {
  const { learner } = await requireLearner();
  await core.undoLastRating(learner.id);
  refresh();
}
