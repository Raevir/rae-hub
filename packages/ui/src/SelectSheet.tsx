// CustomSelect's options on a touch screen: in a bottom sheet instead of a dropdown, which a phone
// has no room for (the on-screen keyboard covers it or the field it hangs from). The search stays at
// the top while the options scroll; picking one closes the sheet, or with `multiple` ticks it and
// keeps the search and the place in the list, until Done.
import { useMemo, useRef, useState } from "react";
import { BottomSheet } from "./BottomSheet";
import type { SelectOption } from "./CustomSelect";

/** From this many options on there's a search (here and in CustomSelect's dropdown), and the sheet takes the screen's height. */
export const SEARCH_FROM = 10;

interface SelectSheetProps<T> {
  title: string;
  options: SelectOption<T>[];
  /** The chosen ones' keys. */
  selected: T[];
  multiple: boolean;
  onToggle: (option: SelectOption<T>) => void;
  onClear: () => void;
  onClose: () => void;
}

const action = "h-11 rounded-xl px-4 text-base font-semibold";

export function SelectSheet<T>({ title, options, selected, multiple, onToggle, onClear, onClose }: SelectSheetProps<T>) {
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const searchable = options.length >= SEARCH_FROM;

  const found = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter(o => o.name.toLowerCase().includes(q)) : options;
  }, [options, query]);

  return (
    <BottomSheet
      title={title}
      onClose={onClose}
      tall={searchable}
      onTop
      heading={<span className="block truncate">{title}{multiple && selected.length > 0 && <span className="font-normal text-gray-400 tabular-nums"> · {selected.length}</span>}</span>}
      headerAction={multiple ? close => (
        <span className="flex items-center gap-1">
          {selected.length > 0 && <button type="button" onClick={onClear} className={`${action} text-gray-300 active:bg-white/10`}>Clear</button>}
          <button type="button" onClick={close} className={`${action} bg-sky-400/25 text-sky-100 ring-1 ring-sky-300/70 active:bg-sky-400/35`}>Done</button>
        </span>
      ) : undefined}
    >
      {close => (
        // Scrolling the options puts the keyboard away.
        <div ref={listRef} onTouchMove={() => { if (document.activeElement === searchRef.current) searchRef.current?.blur(); }}>
          {searchable && (
            <div className="sticky top-0 z-10 -mx-4 bg-gray-900 px-4 pb-2">
              <input
                ref={searchRef}
                type="search"
                enterKeyHint="search"
                value={query}
                onChange={e => {
                  setQuery(e.target.value);
                  listRef.current?.parentElement?.scrollTo(0, 0);
                }}
                onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); e.currentTarget.blur(); } }}
                placeholder="Search"
                aria-label={`Search ${title}`}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                // 16px: iOS Safari zooms into smaller text fields.
                className="h-11 w-full rounded-xl border border-white/10 bg-white/[0.06] px-3 text-base text-gray-100 placeholder:text-gray-500 focus:border-sky-300/70 focus:outline-none"
              />
            </div>
          )}
          {found.length === 0 ? (
            <p className="py-3 text-base text-gray-400">No results</p>
          ) : (
            <ul role="listbox" aria-label={title} aria-multiselectable={multiple || undefined} className="-mx-2 space-y-0.5">
              {found.map(option => {
                const isSelected = selected.includes(option.key);
                return (
                  <li key={String(option.key)} role="option" aria-selected={isSelected}>
                    <button
                      type="button"
                      onClick={() => { onToggle(option); if (!multiple) close(); }}
                      className={`flex min-h-12 w-full touch-manipulation items-center gap-3 rounded-xl px-3 py-2 text-left active:bg-white/10 ${isSelected ? "bg-sky-400/15" : ""}`}
                    >
                      {option.icon && <img src={option.icon} alt="" loading="lazy" className="h-7 w-7 shrink-0" />}
                      {option.content
                        ? <span className="flex min-w-0 flex-1 items-center">{option.content}</span>
                        : <span className={`min-w-0 flex-1 text-base break-words ${isSelected ? "font-semibold text-white" : "text-gray-200"}`}>{option.name}</span>}
                      {/* Several: a box to tick; one: a tick by the chosen one. */}
                      <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${multiple ? `border ${isSelected ? "border-sky-300 bg-sky-400 text-gray-950" : "border-white/30"}` : "text-sky-300"}`} aria-hidden>
                        {isSelected && <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="m5 12 5 5 9-10" /></svg>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
