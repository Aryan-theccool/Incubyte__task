// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { TicketQuantity } from '../src/components/TicketQuantity';
import { canCancel, formatMoney, isBookable } from '../src/utils';

afterEach(cleanup);
describe('ticket selector', () => {
  it('never allows fewer than one or more than the available seats', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<TicketQuantity value={1} max={2} onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Remove one ticket' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Add one ticket' }));
    expect(onChange).toHaveBeenCalledWith(2);
    rerender(<TicketQuantity value={2} max={2} onChange={onChange} />);
    expect(screen.getByRole('button', { name: 'Add one ticket' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Remove one ticket' }));
    expect(onChange).toHaveBeenLastCalledWith(1);
  });
});
describe('booking presentation rules', () => {
  it('disables booking for past events or exhausted inventory', () => {
    expect(isBookable({ dateTime: '2020-01-01T00:00:00Z', seatsAvailable: 4 })).toBe(false);
    expect(isBookable({ dateTime: '2099-01-01T00:00:00Z', seatsAvailable: 0 })).toBe(false);
    expect(isBookable({ dateTime: '2099-01-01T00:00:00Z', seatsAvailable: 4 })).toBe(true);
  });
  it('offers cancellation only for confirmed future bookings', () => {
    expect(canCancel({ status: 'cancelled', event: { dateTime: '2099-01-01T00:00:00Z' } })).toBe(
      false,
    );
    expect(canCancel({ status: 'confirmed', event: { dateTime: '2020-01-01T00:00:00Z' } })).toBe(
      false,
    );
    expect(canCancel({ status: 'confirmed', event: { dateTime: '2099-01-01T00:00:00Z' } })).toBe(
      true,
    );
  });
  it('formats rupee amounts without hiding fractional prices', () => {
    expect(formatMoney(1250.5)).toBe('₹1,250.50');
    expect(formatMoney(999)).toBe('₹999');
    expect(formatMoney(0)).toBe('Free');
  });
});
