"use server";

import { refresh } from "next/cache";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

function deckSlug(formData: FormData) {
  const slug = formData.get("slug");
  if (typeof slug !== "string") throw new Error("Missing Deck slug");
  return slug;
}

export async function enrollAction(formData: FormData) {
  const { learner } = await requireLearner();
  await core.enroll(learner.id, deckSlug(formData));
  refresh();
}

export async function pauseEnrollmentAction(formData: FormData) {
  const { learner } = await requireLearner();
  await core.pauseEnrollment(learner.id, deckSlug(formData));
  refresh();
}

export async function resumeEnrollmentAction(formData: FormData) {
  const { learner } = await requireLearner();
  await core.resumeEnrollment(learner.id, deckSlug(formData));
  refresh();
}
