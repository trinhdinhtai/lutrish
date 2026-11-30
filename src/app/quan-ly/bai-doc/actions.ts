"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { PassageDetails, Side } from "@/core";
import { requireOperator } from "@/server/session";
import { blockerMessage, isLength, isLevel, isUuid } from "./labels";

export type CreatePassageState = { error: string | null };

function detailsFrom(formData: FormData): PassageDetails | null {
  const level = formData.get("level");
  const length = formData.get("length");
  const topicId = formData.get("topicId");
  if (!isLevel(level) || !isLength(length)) return null;
  if (typeof topicId !== "string" || !isUuid(topicId)) return null;
  return { level, length, topicId };
}

export async function createPassageAction(
  _previous: CreatePassageState,
  formData: FormData,
): Promise<CreatePassageState> {
  const operator = await requireOperator();
  const details = detailsFrom(formData);
  if (!details) {
    return { error: "Hãy chọn cấp độ, độ dài và chủ đề." };
  }
  const english = String(formData.get("english") ?? "");
  const vietnamese = String(formData.get("vietnamese") ?? "");
  if (!english.trim() || !vietnamese.trim()) {
    return { error: "Hãy nhập cả bản tiếng Anh và bản tiếng Việt." };
  }
  const id = await operator.createPassage({ ...details, english, vietnamese });
  redirect(`/quan-ly/bai-doc/${id}`);
}

export async function setPassageDetailsAction(
  id: string,
  formData: FormData,
): Promise<void> {
  const operator = await requireOperator();
  const details = detailsFrom(formData);
  if (!details) throw new Error("Missing level, length or Topic");
  await operator.setDraftPassageDetails(id, details);
  refresh();
}

export async function editSentenceAction(
  id: string,
  side: Side,
  position: number,
  text: string,
): Promise<void> {
  const operator = await requireOperator();
  await operator.editDraftSentence(id, side, position, text);
  refresh();
}

export async function mergeSentencesAction(
  id: string,
  side: Side,
  position: number,
): Promise<void> {
  const operator = await requireOperator();
  await operator.mergeDraftSentences(id, side, position);
  refresh();
}

export async function splitSentenceAction(
  id: string,
  side: Side,
  position: number,
  text: string,
  at: number,
): Promise<void> {
  const operator = await requireOperator();
  // The Operator may split text they have not saved yet, so save it first.
  // Saving tidies its spaces, which would move `at`: tidy each piece here
  // and cut where the first one ends.
  const tidy = (piece: string) =>
    piece.normalize("NFC").trim().replace(/\s+/g, " ");
  const before = tidy(text.slice(0, at));
  const after = tidy(text.slice(at));
  await operator.editDraftSentence(id, side, position, `${before} ${after}`);
  await operator.splitDraftSentence(id, side, position, before.length);
  refresh();
}

export type PublishPassageState = { reasons: string[] };

export async function publishPassageAction(
  id: string,
): Promise<PublishPassageState> {
  const operator = await requireOperator();
  const result = await operator.publishPassage(id);
  if (!result.published) {
    return { reasons: result.reasons.map(blockerMessage) };
  }
  refresh();
  return { reasons: [] };
}

export async function deletePassageAction(id: string): Promise<void> {
  const operator = await requireOperator();
  await operator.deleteDraftPassage(id);
  redirect("/quan-ly/bai-doc");
}
