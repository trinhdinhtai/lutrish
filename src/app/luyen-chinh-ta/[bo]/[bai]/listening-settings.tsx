"use client";

import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { dictationChoices, setDictationSetting, useDictationSetting } from "./dictation-settings";

const SPEEDS = dictationChoices("speed").map((value) => ({ value, label: `${value.toLocaleString("vi-VN")}×` }));

/** How the Learner hears a line: put away while a phone's keyboard needs the room. */
export function ListeningSettings() {
  const speed = useDictationSetting("speed");
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 typing:hidden">
      <div className="flex items-center gap-2">
        <Label htmlFor="toc-do" className="font-normal text-muted-foreground">
          Tốc độ
        </Label>
        <Select
          items={SPEEDS}
          value={speed}
          onValueChange={(chosen) => chosen !== null && setDictationSetting("speed", chosen)}
        >
          <SelectTrigger id="toc-do" className="min-w-20 pointer-coarse:data-[size=default]:h-11">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SPEEDS.map(({ value, label }) => (
              <SelectItem key={value} value={value} className="pointer-coarse:min-h-11">
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
