"use client";

import { debounce, parseAsString, useQueryState } from "nuqs";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

/** How long after the last keystroke the search runs. */
const DEBOUNCE_MS = 300;

/**
 * The name box of the Tìm bạn tab. What the Learner types is the `q` of the
 * address: the box shows it at once, and the address follows once they stop
 * typing, so the page searches it and a reload or Back keeps it.
 */
export function SearchBox() {
  const [query, setQuery] = useQueryState(
    "q",
    parseAsString.withDefault("").withOptions({
      // The page searches on the server: each new term asks it again.
      shallow: false,
      scroll: false,
    }),
  );

  return (
    <div className="relative">
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        value={query}
        onChange={(event) => {
          const term = event.target.value;
          // Cleared, the box empties the address at once.
          void setQuery(term, {
            limitUrlUpdates: term ? debounce(DEBOUNCE_MS) : undefined,
          });
        }}
        placeholder="Tìm theo tên, ví dụ: Ngọc Hân"
        aria-label="Tìm bạn học theo tên"
        autoComplete="off"
        className="h-9 pl-9"
      />
    </div>
  );
}
