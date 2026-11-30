"use server";

import { refresh } from "next/cache";
import { BlankTopicNameError, DuplicateTopicError } from "@/core";
import { requireOperator } from "@/server/session";

export type CreateTopicState = { error: string | null };

export async function createTopicAction(
  _previous: CreateTopicState,
  formData: FormData,
): Promise<CreateTopicState> {
  const operator = await requireOperator();
  try {
    await operator.createTopic(String(formData.get("name") ?? ""));
  } catch (error) {
    if (error instanceof DuplicateTopicError) {
      return { error: "Đã có chủ đề với tên này." };
    }
    if (error instanceof BlankTopicNameError) {
      return { error: "Hãy nhập tên chủ đề." };
    }
    throw error;
  }
  refresh();
  return { error: null };
}

export async function setCuratedDeckTopicAction(formData: FormData) {
  const operator = await requireOperator();
  const slug = formData.get("slug");
  const topicId = formData.get("topicId");
  if (typeof slug !== "string" || typeof topicId !== "string" || !topicId) {
    throw new Error("Missing Deck slug or Topic");
  }
  await operator.setCuratedDeckTopic(slug, topicId);
  refresh();
}
