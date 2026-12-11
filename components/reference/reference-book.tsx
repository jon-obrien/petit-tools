"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { ItemList } from "@/components/item-list";
import { ReferenceEntry } from "@/components/reference/reference-entry";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useArrowStep } from "@/lib/use-arrow-step";
import { GUIDE_ENTRIES, GUIDE_SOURCE, LETTERS, letterOf, matchesQuery } from "@/lib/reference/guide";

export function ReferenceBook() {
  const [query, setQuery] = useState("");
  const [letter, setLetter] = useState<string | null>(null);
  const [pickedId, setPickedId] = useState<string | null>(null);
  // On narrow screens the list and the entry take turns. This is true while an entry fills the view.
  const [showingEntry, setShowingEntry] = useState(false);
  const hash = useSyncExternalStore(
    subscribeHash,
    () => window.location.hash,
    () => "",
  );

  const lettersInUse = useMemo(() => new Set(GUIDE_ENTRIES.map(letterOf)), []);
  const visible = GUIDE_ENTRIES.filter(
    (entry) => (!letter || letterOf(entry) === letter) && matchesQuery(entry, query),
  );
  const requested = pickedId ?? hashKeyword(hash);
  const selected = GUIDE_ENTRIES.find((entry) => entry.ids.includes(requested)) ?? null;

  const selectedIndex = visible.findIndex((entry) => entry.id === selected?.id);

  function select(id: string) {
    const entry = GUIDE_ENTRIES.find((candidate) => candidate.id === id);
    setPickedId(id);
    setShowingEntry(true);
    if (entry) window.history.replaceState(null, "", `#${entry.ids[0]}`);
  }

  function stepBy(direction: number) {
    const next = visible[selectedIndex + direction];
    if (next) select(next.id);
  }

  useArrowStep(showingEntry && selectedIndex !== -1, stepBy);

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <aside
        className={cn(
          "max-h-[45dvh] w-full shrink-0 flex-col overflow-hidden border-b md:flex md:max-h-none md:w-72 md:border-r md:border-b-0",
          showingEntry ? "hidden" : "flex",
        )}
      >
        <div className="space-y-2 border-b p-3">
          <Input
            type="search"
            aria-label="Search the function guide"
            placeholder="Search keywords and descriptions"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <div className="flex flex-wrap gap-1">
            {LETTERS.map((item) => (
              <Button
                key={item}
                size="xs"
                variant={letter === item ? "default" : "outline"}
                aria-pressed={letter === item}
                disabled={!lettersInUse.has(item)}
                onClick={() => setLetter(letter === item ? null : item)}
              >
                {item}
              </Button>
            ))}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-2 pr-3 font-mono text-sm">
          {visible.length > 0 ? (
            <ItemList
              items={visible.map((entry) => ({ id: entry.id, label: entry.ids.join(", ") }))}
              selected={selected?.id ?? null}
              onSelectAction={select}
            />
          ) : (
            <p className="p-2 text-sm text-muted-foreground">No keywords match.</p>
          )}
        </div>
      </aside>

      <main className={cn("min-h-0 min-w-0 flex-1 flex-col overflow-y-auto md:flex", showingEntry ? "flex" : "hidden")}>
        <div className="flex items-center gap-2 border-b px-4 py-2 md:hidden">
          <Button variant="ghost" size="sm" onClick={() => setShowingEntry(false)}>
            <ChevronLeft />
            Keywords
          </Button>
          <div className="ml-auto flex items-center">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Previous keyword"
              disabled={selectedIndex <= 0}
              onClick={() => stepBy(-1)}
            >
              <ChevronLeft />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Next keyword"
              disabled={selectedIndex === -1 || selectedIndex >= visible.length - 1}
              onClick={() => stepBy(1)}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col p-6 pr-8">
          {selected ? (
            <ReferenceEntry key={selected.id} entry={selected} />
          ) : (
            <p className="m-auto text-sm text-muted-foreground">Choose a keyword, or search for one.</p>
          )}
          <footer className="mx-auto mt-10 w-full max-w-3xl border-t pt-4 text-xs text-muted-foreground">
            Descriptions and examples are from the{" "}
            <a href={GUIDE_SOURCE.url} target="_blank" rel="noreferrer" className="underline">
              {GUIDE_SOURCE.name}
            </a>{" "}
            by {GUIDE_SOURCE.author}.
          </footer>
        </div>
      </main>
    </div>
  );
}

function subscribeHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function hashKeyword(hash: string) {
  try {
    return decodeURIComponent(hash.slice(1)).toUpperCase();
  } catch {
    return "";
  }
}
