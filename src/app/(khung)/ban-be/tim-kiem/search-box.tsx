"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

/** How long after the last keystroke the search runs. */
const DEBOUNCE_MS = 300;

/** The address of the Tìm bạn tab searching `query`. */
function searchPath(query: string) {
  const q = query.trim();
  return q ? `/ban-be/tim-kiem?q=${encodeURIComponent(q)}` : "/ban-be/tim-kiem";
}

/**
 * The name box of the Tìm bạn tab: it puts what the Learner types in the
 * address once they stop typing, so the page searches it and a reload or
 * Back keeps it. `query` is the term in the address now.
 */
export function SearchBox({ query }: { query: string }) {
  const router = useRouter();
  const [value, setValue] = useState(query);
  // The term this box last put in the address.
  const [sent, setSent] = useState(query);

  // The address changed to a term this box did not send, by Back or
  // Forward: show it. The box's own term arriving late leaves alone what
  // the Learner has typed since.
  if (query !== sent) {
    setSent(query);
    setValue(query);
  }

  useEffect(() => {
    const term = value.trim();
    if (term === query) return;
    const timer = setTimeout(() => {
      setSent(term);
      router.replace(searchPath(term), { scroll: false });
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [value, query, router]);

  return (
    <div className="relative">
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Tìm theo tên, ví dụ: Minh Anh"
        aria-label="Tìm bạn học theo tên"
        autoComplete="off"
        className="h-9 pl-9"
      />
    </div>
  );
}
