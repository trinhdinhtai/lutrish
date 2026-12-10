"use client";

import { useState } from "react";
import { TriangleAlert } from "lucide-react";
import { playFeedback } from "@/components/feedback-sound";
import { Alert, AlertAction, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { OpenedDictationLesson } from "@/core";
import { DictationResult } from "./dictation-result";
import { DictationView } from "./dictation-view";
import { useDictationRun } from "./use-dictation-run";

/** What the Learner is at: the run's lines, or its result. */
type Stage = "lines" | "just-done" | "result";

/**
 * A Dictation Lesson as the Learner left it: at the first line not done, or
 * at the result once there is none. From the result they go on to the next
 * lesson, or redo this one as a new Dictation Run.
 */
export function DictationLessonView({ lesson }: { lesson: OpenedDictationLesson }) {
  const run = useDictationRun(lesson.id, lesson.progress);
  const [stage, setStage] = useState<Stage>(run.complete ? "result" : "lines");

  const notice = run.problem && (
    <Alert variant="destructive">
      <TriangleAlert aria-hidden />
      <AlertDescription>{run.problem.message}</AlertDescription>
      <AlertAction className="top-1/2 -translate-y-1/2">
        {run.problem.canRetry ? (
          <Button variant="outline" size="sm" onClick={run.retry}>
            Thử lại
          </Button>
        ) : (
          <Button variant="outline" size="sm" onClick={() => window.location.reload()}>
            Tải lại
          </Button>
        )}
      </AlertAction>
    </Alert>
  );

  if (stage === "lines") {
    return (
      <DictationView
        lesson={lesson}
        lines={lesson.lines}
        modeName={lesson.collection.name}
        outcomes={run.outcomes}
        notice={notice}
        finishLabel="Xem kết quả"
        onAnswer={run.record}
        onFinish={() => {
          playFeedback("done");
          setStage("just-done");
        }}
      />
    );
  }
  return (
    <DictationResult
      lesson={lesson}
      outcomes={run.outcomes}
      completions={run.completions}
      celebrate={stage === "just-done"}
      settled={run.settled}
      notice={notice}
      onRedo={() => {
        run.redo();
        setStage("lines");
      }}
    />
  );
}
