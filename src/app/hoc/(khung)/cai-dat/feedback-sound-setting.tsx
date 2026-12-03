"use client";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { setFeedbackSoundOn, useFeedbackSoundOn } from "@/components/feedback-sound";

/** Turns the sounds for right and wrong answers on or off, kept in this browser. */
export function FeedbackSoundSetting() {
  const on = useFeedbackSoundOn();

  function choose(value: string[]) {
    const next = value[0];
    if (next === "bat") setFeedbackSoundOn(true);
    else if (next === "tat") setFeedbackSoundOn(false);
  }

  return (
    <ToggleGroup
      variant="outline"
      aria-label="Âm thanh đúng sai"
      value={[on ? "bat" : "tat"]}
      onValueChange={choose}
    >
      <ToggleGroupItem value="bat" className="px-4">
        Bật
      </ToggleGroupItem>
      <ToggleGroupItem value="tat" className="px-4">
        Tắt
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
