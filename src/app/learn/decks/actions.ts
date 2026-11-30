"use server";

import { refresh } from "next/cache";
import { core } from "@/server/core";
import { requireLearner } from "@/server/session";

export async function enrollAction(formData: FormData) {
  const { learner } = await requireLearner();
  const slug = formData.get("slug");
  if (typeof slug !== "string") throw new Error("Missing Deck slug");

  await core.enroll(learner.id, slug);
  refresh();
}
