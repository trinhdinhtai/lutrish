"use client";

import { useId } from "react";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { dictationChoices, setDictationSetting, useDictationSetting, type DictationValue } from "./dictation-settings";

const SPEEDS = dictationChoices("speed").map((value) => ({ value, label: `${value.toLocaleString("vi-VN")}×` }));
const AUTO_REPEATS = dictationChoices("auto-repeats").map((value) => ({ value, label: `${value} lần` }));

/**
 * How the Learner hears a line: how fast, and how often it plays again by
 * itself. Put away while a phone's keyboard needs the room.
 */
export function ListeningSettings({
  onAutoRepeats,
}: {
  onAutoRepeats: (count: DictationValue<"auto-repeats">) => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-2 sm:gap-x-4 typing:hidden">
      <Choice
        label="Tốc độ"
        items={SPEEDS}
        value={useDictationSetting("speed")}
        onChoose={(speed) => setDictationSetting("speed", speed)}
      />
      <Choice
        label="Tự phát lại"
        items={AUTO_REPEATS}
        value={useDictationSetting("auto-repeats")}
        onChoose={onAutoRepeats}
      />
    </div>
  );
}

function Choice<Value extends number>({
  label,
  items,
  value,
  onChoose,
}: {
  label: string;
  items: { value: Value; label: string }[];
  value: Value;
  onChoose: (value: Value) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      <Label htmlFor={id} className="font-normal text-muted-foreground">
        {label}
      </Label>
      <Select items={items} value={value} onValueChange={(chosen) => chosen !== null && onChoose(chosen)}>
        <SelectTrigger id={id} className="min-w-17 sm:min-w-20 pointer-coarse:data-[size=default]:h-11">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value} className="pointer-coarse:min-h-11">
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
