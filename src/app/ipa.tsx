import type { Accent } from "@/core";

/** A Word's IPA in the accent the Learner chose in Cài đặt. */
export function Ipa({ word, accent }: { word: { ipaUk: string; ipaUs: string }; accent: Accent }) {
  return (
    <span lang="en" title={accent === "uk" ? "Giọng Anh-Anh" : "Giọng Anh-Mỹ"}>
      {accent === "uk" ? word.ipaUk : word.ipaUs}
    </span>
  );
}
