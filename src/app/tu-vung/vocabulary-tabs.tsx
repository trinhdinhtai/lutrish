import Link from "next/link";
import { cn } from "@/lib/utils";
import { MY_LISTS_PATH } from "@/app/tu-vung-labels";

const TABS = [
  { key: "courses", label: "Khoá học", href: "/tu-vung" },
  { key: "mine", label: "Từ vựng của tôi", href: MY_LISTS_PATH },
] as const;

/** Moves between the Courses and the Learner's own Word Lists under Từ vựng. */
export function VocabularyTabs({ current }: { current: (typeof TABS)[number]["key"] }) {
  return (
    <nav aria-label="Từ vựng" className="self-start">
      <ul className="inline-flex gap-1 rounded-xl bg-muted p-1">
        {TABS.map((tab) => {
          const active = tab.key === current;
          return (
            <li key={tab.key}>
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-8 items-center rounded-lg px-3 text-sm font-medium outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50",
                  active
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
