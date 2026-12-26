"use client";

import { useId, useState, type KeyboardEvent } from "react";
import { RiCloseLine } from "react-icons/ri";

/**
 * Editable list of short strings (roles, languages, technologies).
 * Enter or comma adds; Backspace on an empty field removes the last tag.
 */
export function TagInput({
  value,
  onChange,
  placeholder = "Type and press Enter",
  suggestions,
  max,
}: {
  value: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  suggestions?: string[];
  max?: number;
}) {
  const [draft, setDraft] = useState("");
  const listId = useId();
  const full = max !== undefined && value.length >= max;

  function add(raw: string) {
    const tag = raw.trim();
    if (!tag || full) return;
    if (value.some((existing) => existing.toLowerCase() === tag.toLowerCase())) return;
    onChange([...value, tag]);
    setDraft("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      add(draft);
    } else if (event.key === "Backspace" && !draft && value.length > 0) {
      onChange(value.slice(0, -1));
    }
  }

  return (
    <div className="input flex flex-wrap items-center gap-1.5 !px-2 !py-1.5">
      {value.map((tag) => (
        <span key={tag} className="inline-flex items-center gap-1 rounded-[5px] bg-tile py-1 pl-2.5 pr-1 text-[15px] text-soft">
          {tag}
          <button
            type="button"
            onClick={() => onChange(value.filter((item) => item !== tag))}
            aria-label={`Remove ${tag}`}
            className="grid size-6 cursor-pointer place-items-center rounded-[4px] text-faint transition-colors hover:text-bad"
          >
            <RiCloseLine aria-hidden className="size-4" />
          </button>
        </span>
      ))}
      <input
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={onKeyDown}
        onBlur={() => add(draft)}
        disabled={full}
        list={suggestions ? listId : undefined}
        aria-label="New item"
        placeholder={full ? `${max} at most` : placeholder}
        className="h-8 min-w-[140px] flex-1 bg-transparent px-1.5 outline-none placeholder:text-[#7d776d]"
      />
      {suggestions && (
        <datalist id={listId}>
          {suggestions
            .filter((item) => !value.includes(item))
            .map((item) => (
              <option key={item} value={item} />
            ))}
        </datalist>
      )}
    </div>
  );
}
