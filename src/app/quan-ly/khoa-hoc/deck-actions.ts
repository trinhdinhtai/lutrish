"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import {
  BlankTitleError,
  LevelNotOnScaleError,
  type CuratedDeckDetails,
} from "@/core";
import { requireOperator } from "@/server/session";
import { NO_TOPIC } from "./labels";

export type DeckFormState = { error: string | null; saved?: boolean };

const MISSING = "Hãy nhập tiêu đề và chọn trình độ.";

function detailsFrom(formData: FormData): CuratedDeckDetails | null {
  const title = formData.get("title");
  const description = formData.get("description") ?? "";
  const level = formData.get("level");
  const topicKey = formData.get("topicKey");
  if (typeof title !== "string" || typeof description !== "string") return null;
  if (typeof level !== "string" || !level) return null;
  return {
    title,
    description,
    level,
    topicKey:
      typeof topicKey === "string" && topicKey && topicKey !== NO_TOPIC
        ? topicKey
        : null,
  };
}

function deckErrorMessage(error: unknown): string {
  if (error instanceof BlankTitleError) return "Hãy nhập tiêu đề bộ từ.";
  if (error instanceof LevelNotOnScaleError) {
    return "Trình độ này không thuộc thang của khoá học.";
  }
  throw error;
}

export async function createDeckAction(
  courseSlug: string,
  _previous: DeckFormState,
  formData: FormData,
): Promise<DeckFormState> {
  const operator = await requireOperator();
  const details = detailsFrom(formData);
  if (!details) return { error: MISSING };
  let slug: string;
  try {
    slug = await operator.createDraftDeck(courseSlug, details);
  } catch (error) {
    return { error: deckErrorMessage(error) };
  }
  redirect(`/quan-ly/khoa-hoc/${courseSlug}/${slug}`);
}

export async function editDeckAction(
  slug: string,
  _previous: DeckFormState,
  formData: FormData,
): Promise<DeckFormState> {
  const operator = await requireOperator();
  const details = detailsFrom(formData);
  if (!details) return { error: MISSING };
  try {
    await operator.editCuratedDeck(slug, details);
  } catch (error) {
    return { error: deckErrorMessage(error) };
  }
  refresh();
  return { error: null, saved: true };
}

export async function publishDeckAction(slug: string): Promise<void> {
  const operator = await requireOperator();
  await operator.publishCuratedDeck(slug);
  refresh();
}

export async function hideDeckAction(slug: string): Promise<void> {
  const operator = await requireOperator();
  await operator.hideCuratedDeck(slug);
  refresh();
}

export async function deleteDraftDeckAction(
  courseSlug: string,
  slug: string,
): Promise<void> {
  const operator = await requireOperator();
  await operator.deleteDraftDeck(slug);
  redirect(`/quan-ly/khoa-hoc/${courseSlug}`);
}
