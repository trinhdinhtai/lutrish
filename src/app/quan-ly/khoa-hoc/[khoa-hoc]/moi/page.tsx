import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireOperator } from "@/server/session";
import { levelLabel } from "@/app/hoc/tu-vung/labels";
import { OperatorShell } from "../../../operator-shell";
import { CreateDeckForm } from "./create-deck-form";

export const metadata: Metadata = {
  title: "Thêm bộ từ · Lutrish",
  robots: { index: false },
};

type Props = PageProps<"/quan-ly/khoa-hoc/[khoa-hoc]/moi">;

export default function NewDeckPage({ params }: Props) {
  return (
    <Suspense
      fallback={
        <OperatorShell>
          <p className="text-muted-foreground">Đang tải…</p>
        </OperatorShell>
      }
    >
      <NewDeck params={params} />
    </Suspense>
  );
}

async function NewDeck({ params }: { params: Props["params"] }) {
  const operator = await requireOperator();
  const { "khoa-hoc": courseSlug } = await params;
  const [course, topics] = await Promise.all([
    operator.getCourse(courseSlug),
    operator.listTopics(),
  ]);
  if (!course) notFound();

  return (
    <OperatorShell
      back={{ href: `/quan-ly/khoa-hoc/${course.slug}`, label: course.title }}
    >
      <section className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">
          Thêm bộ từ vào {course.title}
        </h1>
        <p className="text-muted-foreground">
          Bộ từ mới là bản nháp: người học chưa thấy cho đến khi bạn đăng.
        </p>
      </section>
      <CreateDeckForm
        courseSlug={course.slug}
        levels={course.levels.map((level) => ({
          value: level,
          label: levelLabel(course.levelScale, level),
        }))}
        topics={topics}
      />
    </OperatorShell>
  );
}
