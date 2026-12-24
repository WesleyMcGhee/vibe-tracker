"use client";

import { useRef, useState } from "react";
import { Autocomplete } from "@base-ui/react/autocomplete";
import { Input } from "@/components/ui/input";
import type { CityMatch } from "@/lib/cities";

const DELAY_MS = 150;

interface CityInputProps {
  id: string;
  name: string;
  defaultValue?: string;
  /** Called when a suggestion is picked, which also names the state. */
  onPickState: (state: string) => void;
}

export function CityInput({ id, name, defaultValue = "", onPickState }: CityInputProps) {
  const [value, setValue] = useState(defaultValue);
  const [matches, setMatches] = useState<CityMatch[]>([]);
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const request = useRef<AbortController>(null);

  function cancelSearch() {
    clearTimeout(timer.current);
    request.current?.abort();
  }

  function close() {
    cancelSearch();
    setOpen(false);
  }

  function search(query: string) {
    cancelSearch();
    timer.current = setTimeout(() => void showMatches(query), DELAY_MS);
  }

  async function showMatches(query: string) {
    const controller = new AbortController();
    request.current = controller;
    let found: CityMatch[] = [];
    try {
      const response = await fetch(`/api/cities?q=${encodeURIComponent(query)}`, {
        signal: controller.signal,
      });
      if (response.ok) found = (await response.json()) as CityMatch[];
    // eslint-disable-next-line no-restricted-syntax -- every keystroke aborts the last request, so this is not a failure.
    } catch {
      // Suggestions are optional. The typed city still saves.
    }
    if (controller.signal.aborted) return;
    setMatches(found);
    setOpen(found.length > 0);
  }

  return (
    <Autocomplete.Root
      items={matches}
      // The server already filtered them.
      mode="none"
      value={value}
      onValueChange={(next, details) => {
        setValue(next);
        if (details.reason === "input-change") search(next);
      }}
      open={open}
      // Only a search result opens the list, so this only ever closes it.
      onOpenChange={(next) => {
        if (!next) close();
      }}
      name={name}
      required
    >
      {/* Leaving the field drops any search still on its way, so nothing opens behind the user. */}
      <Autocomplete.Input id={id} render={<Input />} onBlur={close} />
      {/*
        No `Autocomplete.Popup`: it hides the rest of the form from screen readers while open.
        Without it Base UI neither unmounts a closed list nor fills the input from a picked item,
        so this component does both.
      */}
      {open && (
        <Autocomplete.Portal>
          {/* Keeps focus in the input, or its blur would close the list on a click or a scroll. */}
          <Autocomplete.Positioner
            sideOffset={4}
            align="start"
            onMouseDown={(event) => event.preventDefault()}
            className="isolate z-50 max-h-[min(15rem,var(--available-height))] min-w-(--anchor-width) overflow-y-auto rounded-lg bg-popover text-popover-foreground shadow-md ring-1 ring-foreground/10"
          >
            <Autocomplete.List className="p-1">
              {(match: CityMatch) => (
                <Autocomplete.Item
                  key={`${match.city}, ${match.state}`}
                  value={match}
                  onClick={() => {
                    setValue(match.city);
                    onPickState(match.state);
                  }}
                  className="cursor-default rounded-md px-1.5 py-1 text-sm select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                >
                  {match.city}, {match.state}
                </Autocomplete.Item>
              )}
            </Autocomplete.List>
          </Autocomplete.Positioner>
        </Autocomplete.Portal>
      )}
    </Autocomplete.Root>
  );
}
