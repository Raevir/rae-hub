// A dropdown to pick one option, or several (`multiple`): the chosen ones in the field (each with
// an × to take it out), the options in a list under it with a search box. The calendar's filters
// and the FGO bond page use it (moved here from the calendar: CLAUDE.md, "Shared code goes into a
// package"). Options may carry an icon: its address. On a touch screen the options open in a
// bottom sheet instead (SelectSheet.tsx), and the field is only a button: no × on the chosen ones
// (too small to tap; they're unticked in the sheet) and no text field inside for iOS to focus.
import { useMemo, useState, useRef, useCallback, useEffect, useLayoutEffect, type KeyboardEvent, type ChangeEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { SEARCH_FROM, SelectSheet } from "./SelectSheet";
import { usePortal } from "./usePortal";
import { isTouch } from "./useIsPhone";

export interface SelectOption<T = string> {
  key: T;
  name: string;
  /** The icon's address (an image). */
  icon?: string;
  /** Shown instead of the name, e.g. as a chip in its color; the search still goes by the name. */
  content?: ReactNode;
}

interface CustomSelectProps<T = string> {
  value: T[] | T | null | undefined;
  onChange: (value: T[] | T | null) => void;
  options: SelectOption<T>[];
  placeholder?: string;
  className?: string;
  multiple?: boolean;
  /** What it chooses, for screen readers (the placeholder otherwise). */
  label?: string;
  /** Small, for a toolbar: as wide as its text, as tall as the buttons beside it (as Segmented's `compact`). One choice only. */
  compact?: boolean;
}

const icon = "h-4 w-4 shrink-0";
const ChevronDown = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className={`${icon} text-gray-300`} aria-hidden><path d="m6 9 6 6 6-6" /></svg>
);
const Cross = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" className={icon} aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
);
const Check = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className={`${icon} text-green-400`} aria-hidden><path d="m5 12 5 5 9-10" /></svg>
);
const Box = () => <span className={`${icon} rounded-[3px] bg-gray-400`} aria-hidden />;

export function CustomSelect<T = string>({
  value,
  onChange,
  options,
  placeholder = "Select an option",
  className = "",
  multiple = false,
  label,
  compact = false,
}: CustomSelectProps<T>) {
  const [query, setQuery] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const normalizedValue = multiple
    ? (Array.isArray(value) ? value : (value ? [value] : []))
    : (Array.isArray(value) ? value[0] || null : value ?? null);

  const selectedOptions = useMemo(() =>
    multiple
      ? options.filter(option => (normalizedValue as T[]).includes(option.key))
      : (normalizedValue ? [options.find(option => option.key === normalizedValue)!].filter(Boolean) : []),
    [multiple, options, normalizedValue]
  );
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const portalInputRef = useRef<HTMLInputElement | null>(null);

  const { openPortal, closePortal, togglePortal, panelProps, isPortalOpen, portalRef } = usePortal({ wrapperRef });
  const placed = panelProps !== null;

  const [touch] = useState(isTouch);
  const [sheetOpen, setSheetOpen] = useState(false);

  // Opened: straight into the search box.
  useEffect(() => {
    if (isPortalOpen && placed) portalInputRef.current?.focus();
  }, [isPortalOpen, placed]);

  // The list keeps the height it opened with while a search shortens it: opened above the field, its
  // search box would move down.
  const [openHeight, setOpenHeight] = useState<number | null>(null);
  useLayoutEffect(() => setOpenHeight(placed ? portalRef.current?.offsetHeight ?? null : null), [placed, portalRef]);

  // Nor does the field grow with the chosen ones while the list is open: the list hangs from it, so its
  // search box would move at each pick. It takes the height they need once closed.
  const fieldRef = useRef<HTMLDivElement | null>(null);
  const [fieldHeight, setFieldHeight] = useState<number | null>(null);
  useLayoutEffect(() => setFieldHeight(isPortalOpen ? fieldRef.current?.offsetHeight ?? null : null), [isPortalOpen]);

  // Focuses the field without opening the list, which tabbing into it does.
  const keepClosedRef = useRef(false);
  const focusField = useCallback(() => {
    keepClosedRef.current = true;
    inputRef.current?.focus({ preventScroll: true });
    keepClosedRef.current = false;
  }, []);

  // Closed: the search starts afresh next time, and the focus the search box had goes back to the
  // field, so Tab carries on from there.
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (!isPortalOpen) {
      setQuery("");
      setHighlightedIndex(-1);
      if (wasOpenRef.current && document.activeElement === document.body) focusField();
    }
    wasOpenRef.current = isPortalOpen;
  }, [isPortalOpen, focusField]);

  const filteredOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return options;
    return options.filter(o => o.name.toLowerCase().includes(normalizedQuery));
  }, [options, query]);

  const handleOptionSelect = useCallback((option: SelectOption<T>) => {
    if (multiple) {
      const currentValues = normalizedValue as T[];
      const isSelected = currentValues.includes(option.key);
      const newValue = isSelected ? currentValues.filter(v => v !== option.key) : [...currentValues, option.key];

      onChange(newValue.length > 0 ? newValue : null);
      setQuery("");
      setHighlightedIndex(-1);
    } else {
      onChange(option.key);
      closePortal();
    }
  }, [onChange, closePortal, multiple, normalizedValue]);

  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey || e.metaKey) return; // the page's shortcuts (Ctrl+Enter saves a form)
    if (!isPortalOpen) {
      if (e.key === "ArrowDown" || e.key === "Enter") {
        e.preventDefault();
        openPortal();
      }
      return;
    }
    switch (e.key) {
      case "Tab":
        // The list is at the end of the page: move on from the field instead.
        focusField();
        closePortal();
        break;
      case "ArrowDown":
        e.preventDefault();
        setHighlightedIndex(prev => (prev < filteredOptions.length - 1 ? prev + 1 : prev));
        break;
      case "ArrowUp":
        e.preventDefault();
        setHighlightedIndex(prev => (prev > 0 ? prev - 1 : -1));
        break;
      case "Enter":
        e.preventDefault();
        if (highlightedIndex >= 0 && filteredOptions[highlightedIndex]) {
          handleOptionSelect(filteredOptions[highlightedIndex]);
        }
        break;
      case "Escape":
        e.preventDefault();
        closePortal();
        break;
    }
  }, [highlightedIndex, filteredOptions, handleOptionSelect, isPortalOpen, openPortal, closePortal, focusField]);

  const handleInputChange = useCallback((e: ChangeEvent<HTMLInputElement>) => {
    setQuery(e.target.value);
    if (!isPortalOpen) {
      openPortal();
    }
    setHighlightedIndex(-1);
  }, [openPortal, isPortalOpen]);

  // Tabbing into the field opens the list (a keyboard's way in; taps go through onClick).
  const handleInputFocus = () => { if (!keepClosedRef.current) openPortal(); };

  return (
    <div ref={wrapperRef} className={`relative ${compact ? "" : "w-full"} ${className}`}>
      <div
        ref={fieldRef}
        style={fieldHeight === null ? undefined : { height: fieldHeight, overflow: "clip" }}
        className={`relative w-full cursor-default text-left text-gray-100 focus-within:ring-2 focus-within:ring-amber-500 focus:outline-none ${compact
          ? "h-11 rounded-xl bg-white/[0.05] py-1 pr-9 pl-3 ring-1 ring-white/[0.1] transition-colors hover:bg-white/[0.08] sm:h-9"
          : `${multiple && !touch ? "min-h-12" : "h-12"} rounded-lg border border-gray-600 bg-gray-800 py-2 pr-10 pl-3 sm:text-base`}`}
        {...(touch ? {
          role: "button",
          tabIndex: 0,
          "aria-haspopup": "dialog" as const,
          "aria-label": `${label ?? placeholder}${selectedOptions.length > 0 ? `: ${selectedOptions.map(o => o.name).join(", ")}` : ""}`,
          onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setSheetOpen(true); } },
        } : {})}
        onClick={(e) => {
          e.stopPropagation();
          if (touch) { setSheetOpen(true); return; }
          // A second click on the field closes it again.
          togglePortal();
          focusField();
        }}
      >
        {multiple ? (
          // On a touch screen one line, with how many: a field that grew would move the sheet it's in.
          <div className="flex h-full items-center gap-2">
          <div className={`flex min-w-0 items-center gap-1 ${touch ? "flex-1 overflow-hidden" : "flex-wrap"}`}>
            {selectedOptions.length > 0 ? (
              selectedOptions.map((option) => (
                <span
                  key={String(option.key)}
                  className={`inline-flex items-center gap-1 rounded bg-slate-900 px-2 text-gray-100 transition-colors hover:opacity-80 ${touch ? "max-w-full shrink-0 py-0.5" : "py-1"}`}
                >
                  {option.icon && <img src={option.icon} alt="" loading="lazy" className="h-6 w-6" />}
                  {option.content ?? <span className="truncate text-base">{option.name}</span>}
                  {!touch && <button
                    type="button"
                    aria-label={`Remove ${option.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      const currentValues = normalizedValue as T[];
                      const rest = currentValues.filter(v => v !== option.key);
                      onChange(rest.length > 0 ? rest : null);
                    }}
                    className="ml-1 rounded-full p-0.5 hover:bg-black/20"
                  >
                    <Cross />
                  </button>}
                </span>
              ))
            ) : (
              <span className="self-center truncate text-base text-gray-300">{placeholder}</span>
            )}
          </div>
          {touch && selectedOptions.length > 1 && <span className="shrink-0 text-base text-gray-300 tabular-nums">{selectedOptions.length}</span>}
          </div>
        ) : (
          <span className="flex h-full items-center gap-2">
            {selectedOptions[0]?.icon && <img src={selectedOptions[0].icon} alt="" loading="lazy" className="h-7 w-7 shrink-0" />}
            {selectedOptions[0]?.content ?? (
              <span className={`block self-center truncate ${compact ? "text-sm text-gray-100 sm:text-base" : "text-base text-gray-300"}`}>
                {selectedOptions[0]?.name || placeholder}
              </span>
            )}
          </span>
        )}

        <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2">
          <ChevronDown />
        </span>
        {!touch && <input
          ref={inputRef}
          type="text"
          className="sr-only"
          aria-label={label ?? placeholder}
          aria-expanded={isPortalOpen}
          role="combobox"
          value={query}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={handleInputFocus}
          autoComplete="off"
        />}
      </div>

      {sheetOpen && (
        // The sheet is drawn at the end of the page, but its events come up through here in React: kept
        // from the form or dialog this is in (a tap outside its panel closes it).
        <div className="contents" onClick={e => e.stopPropagation()} onMouseDown={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}>
          <SelectSheet
            title={label ?? placeholder}
            options={options}
            selected={selectedOptions.map(o => o.key)}
            multiple={multiple}
            onToggle={handleOptionSelect}
            onClear={() => onChange(null)}
            onClose={() => setSheetOpen(false)}
          />
        </div>
      )}

      {isPortalOpen && panelProps && createPortal(
        <div
          {...panelProps}
          style={{ ...panelProps.style, minHeight: openHeight === null ? undefined : `min(${openHeight}px, var(--portal-room))` }}
          role="listbox"
          aria-label={label ?? placeholder}
          aria-multiselectable={multiple || undefined}
          className="max-h-[min(24rem,var(--portal-room,24rem))] overflow-auto overscroll-contain rounded-lg bg-gray-800 pb-1 shadow-lg ring-1 ring-black/5 focus:outline-none sm:text-base"
        >
        {/* A few options need no search box (as SelectSheet); typing still finds one. */}
        {options.length >= SEARCH_FROM && <div className="sticky top-0 z-11 border-b border-gray-700 bg-gray-800 p-2">
          <input
            ref={portalInputRef}
            type="text"
            value={query}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            className="w-full rounded-md bg-gray-700 px-3 py-2 text-base text-white placeholder-gray-400 ring-1 ring-gray-600 outline-none ring-inset focus:ring-2 focus:ring-amber-500"
            placeholder="Search..."
            autoComplete="off"
          />
        </div>}
        {filteredOptions.length === 0 ? (
          <div className="px-4 py-3 text-sm text-gray-300 sm:text-base">No results</div>
        ) : (
          filteredOptions.map((option, index) => {
            const isSelected = Array.isArray(normalizedValue)
              ? normalizedValue.includes(option.key)
              : option.key === normalizedValue;

            return (
              <div
                key={`${String(option.key)}_${index}`}
                role="option"
                aria-selected={isSelected}
                className={`relative cursor-pointer px-4 py-2 select-none ${index === highlightedIndex ? "bg-gray-700" : ""} hover:bg-gray-700`}
                // The search box keeps the focus (a mouse press would take it).
                onMouseDown={e => e.preventDefault()}
                onClick={() => handleOptionSelect(option)}
              >
                <div className="flex items-center gap-2">
                  {isSelected ? <Check /> : <Box />}
                  <div className="flex min-w-0 items-center gap-2">
                    {option.icon && <img src={option.icon} alt="" loading="lazy" className="h-6 w-6 shrink-0" />}
                    {option.content ?? (
                      <span className={`block truncate text-base text-gray-100 ${isSelected ? "font-semibold" : "font-normal"}`}>
                        {option.name}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        </div>,
        document.body,
      )}
    </div>
  );
}
