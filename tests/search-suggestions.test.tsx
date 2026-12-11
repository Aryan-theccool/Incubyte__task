// @vitest-environment jsdom
import { useState } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { HeroSearch } from '../src/components/HeroSearch';

const arijit = {
  id: 'event-arijit',
  code: 'EN-ARIJIT',
  name: 'Arijit Singh — live in concert',
  venue: 'Jio World Garden, Mumbai',
  category: 'concert' as const,
  dateTime: '2027-01-16T14:30:00.000Z',
  ticketPrice: 1999,
  seatsAvailable: 150,
};

const fetchMock = vi.fn();

function Harness({ authenticated, onSearch }: { authenticated: boolean; onSearch: () => void }) {
  const [q, setQ] = useState('');
  return <HeroSearch value={q} onChange={setQ} onSearch={onSearch} authenticated={authenticated} />;
}

function searchCalls() {
  return fetchMock.mock.calls.filter(([url]) => String(url).startsWith('/api/events/search'));
}

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue({
    ok: true,
    status: 200,
    json: async () => ({ events: [arijit] }),
  });
  vi.stubGlobal('fetch', fetchMock);
  sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('HeroSearch type-ahead suggestions', () => {
  it('debounces typing and suggests matching events from the real search endpoint', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<Harness authenticated onSearch={onSearch} />);

    await user.type(screen.getByLabelText('Search events or venues'), 'arijit');

    expect(await screen.findByRole('option', { name: /Arijit Singh/ })).toBeInTheDocument();
    expect(searchCalls()).toHaveLength(1);
    expect(searchCalls()[0][0]).toBe('/api/events/search?q=arijit');
    expect(onSearch).not.toHaveBeenCalled();
  });

  it('fills the field and runs the search when a suggestion is clicked', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<Harness authenticated onSearch={onSearch} />);

    const input = screen.getByLabelText('Search events or venues');
    await user.type(input, 'arijit');
    await user.click(await screen.findByRole('option', { name: /Arijit Singh/ }));

    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(input).toHaveValue(arijit.name);
    await waitFor(() =>
      expect(
        searchCalls().some(([url]) => String(url).includes(encodeURIComponent(arijit.name))),
      ).toBe(true),
    );
    // The follow-up lookup for the picked name must not reopen the list.
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('supports arrow-key navigation and Enter to pick', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<Harness authenticated onSearch={onSearch} />);

    const input = screen.getByLabelText('Search events or venues');
    await user.type(input, 'arijit');
    await screen.findByRole('listbox');
    await user.keyboard('{ArrowDown}{Enter}');

    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(input).toHaveValue(arijit.name);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('closes the list on Escape without running the search', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<Harness authenticated onSearch={onSearch} />);

    await user.type(screen.getByLabelText('Search events or venues'), 'arijit');
    await screen.findByRole('listbox');
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(onSearch).not.toHaveBeenCalled();
  });

  it('fetches nothing for signed-out visitors but still submits the form', async () => {
    const user = userEvent.setup();
    const onSearch = vi.fn();
    render(<Harness authenticated={false} onSearch={onSearch} />);

    const input = screen.getByLabelText('Search events or venues');
    await user.type(input, 'arijit');
    await new Promise((resolve) => setTimeout(resolve, 400));

    expect(searchCalls()).toHaveLength(0);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Find my thing/ }));
    expect(onSearch).toHaveBeenCalledTimes(1);
  });
});
