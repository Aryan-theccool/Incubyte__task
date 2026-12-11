import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { api } from '../api';
import type { Event as TicketEvent } from '../types';
import { eventDate } from '../utils';

interface HeroSearchProps {
  value: string;
  onChange: (value: string) => void;
  onSearch: () => void;
  authenticated: boolean;
}

const MIN_QUERY = 2;
const DEBOUNCE_MS = 250;
const MAX_SUGGESTIONS = 6;

/**
 * The hero search field with live type-ahead suggestions.
 *
 * Suggestions come from the real event catalogue through the existing
 * `GET /api/events/search?q=` endpoint (debounced, aborted when stale),
 * never from a local mock list. Signed-out visitors still get the plain
 * field: the endpoint requires authentication, so nothing is fetched.
 */
export function HeroSearch({ value, onChange, onSearch, authenticated }: HeroSearchProps) {
  const [suggestions, setSuggestions] = useState<TicketEvent[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // Query the list was dismissed for (pick, Escape or blur), so it does not
  // reopen for that same query; a different query clears it.
  const dismissedFor = useRef('');

  const trimmed = value.trim();

  useEffect(() => {
    if (!authenticated || trimmed.length < MIN_QUERY) {
      setSuggestions([]);
      setOpen(false);
      setActive(-1);
      return;
    }
    if (dismissedFor.current && dismissedFor.current !== trimmed) dismissedFor.current = '';
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      api<{ events: TicketEvent[] }>(`/events/search?q=${encodeURIComponent(trimmed)}`, {
        signal: controller.signal,
      })
        .then(({ events }) => {
          if (controller.signal.aborted) return;
          if (dismissedFor.current === trimmed) {
            dismissedFor.current = '';
            return;
          }
          setSuggestions(events.slice(0, MAX_SUGGESTIONS));
          setOpen(true);
          setActive(-1);
        })
        .catch(() => {
          /* Stale or failed lookups are silent; submitting still runs the search. */
        });
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [trimmed, authenticated]);

  function dismiss() {
    dismissedFor.current = trimmed;
    setOpen(false);
    setActive(-1);
  }

  function pick(event: TicketEvent) {
    dismissedFor.current = event.name.trim();
    setSuggestions([]);
    setOpen(false);
    setActive(-1);
    onChange(event.name);
    onSearch();
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      setSuggestions([]);
      dismiss();
      return;
    }
    if (!open || suggestions.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => (index + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => (index <= 0 ? suggestions.length - 1 : index - 1));
    } else if (event.key === 'Enter' && active >= 0) {
      event.preventDefault();
      pick(suggestions[active]);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    onSearch();
  }

  const listId = 'hero-search-suggestions';

  return (
    <form className="hero-search" onSubmit={submit} role="search">
      <Search size={20} />
      <div className="hero-search-field">
        <input
          aria-label="Search events or venues"
          placeholder="An artist, an event, a place…"
          value={value}
          maxLength={200}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open && suggestions.length > 0}
          aria-controls={listId}
          aria-activedescendant={open && active >= 0 ? `${listId}-option-${active}` : undefined}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={onKeyDown}
          onFocus={() => {
            if (suggestions.length > 0) setOpen(true);
          }}
          onBlur={() => {
            dismissedFor.current = trimmed;
            setOpen(false);
            setActive(-1);
          }}
        />
        {open && suggestions.length > 0 && (
          <div className="search-suggestions">
            <ul id={listId} role="listbox" aria-label="Event suggestions">
              {suggestions.map((event, index) => (
                <li
                  key={event.id}
                  id={`${listId}-option-${index}`}
                  role="option"
                  aria-selected={index === active}
                  className={index === active ? 'active' : ''}
                  onMouseEnter={() => setActive(index)}
                  onMouseDown={(mouseEvent) => {
                    // Keep the input focused so blur does not close the list first.
                    mouseEvent.preventDefault();
                    pick(event);
                  }}
                >
                  <span className="suggestion-name">{event.name}</span>
                  <span className="suggestion-meta">
                    {event.venue} · {eventDate(event.dateTime)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <button className="button button-primary" type="submit">
        <span>Find my thing</span>
        <ArrowRight size={18} />
      </button>
    </form>
  );
}
