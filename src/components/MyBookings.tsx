import { useEffect, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
  LoaderCircle,
  MapPin,
  Ticket,
} from 'lucide-react';
import type { Booking } from '../types';
import { api, post } from '../api';
import { canCancel, eventDate, eventTime, formatMoney, messageOf } from '../utils';
import { EventArt } from './EventArt';
import { Modal } from './Modal';

export function MyBookings({
  onExplore,
  onRefresh,
  notify,
}: {
  onExplore: () => void;
  onRefresh: () => void;
  notify: (message: string) => void;
}) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('upcoming');
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const [cancelError, setCancelError] = useState('');
  const [busy, setBusy] = useState(false);
  async function load() {
    setLoading(true);
    setError('');
    try {
      setBookings((await api<{ bookings: Booking[] }>('/bookings/me')).bookings);
    } catch (error) {
      setError(messageOf(error));
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  async function cancel() {
    setBusy(true);
    setCancelError('');
    try {
      await post(`/bookings/${cancelling!.id}/cancel`);
      setCancelling(null);
      await load();
      onRefresh();
      notify('Booking cancelled. Your seats have been returned.');
    } catch (error) {
      setCancelError(messageOf(error));
    } finally {
      setBusy(false);
    }
  }
  const filtered = bookings.filter((booking) =>
    tab === 'cancelled'
      ? booking.status === 'cancelled'
      : booking.status === 'confirmed' &&
        (tab === 'upcoming'
          ? Date.parse(booking.event.dateTime) > Date.now()
          : Date.parse(booking.event.dateTime) <= Date.now()),
  );
  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <span className="eyebrow">GOOD TIMES, ALL IN ONE PLACE</span>
          <h1>Your plans look good.</h1>
          <p>Less digging through emails. More looking forward to it.</p>
        </div>
        <button className="button button-secondary" onClick={onExplore}>
          Find your next event <ArrowRight size={17} />
        </button>
      </div>
      <div className="booking-tabs" aria-label="Filter bookings">
        {['upcoming', 'past', 'cancelled'].map((value) => (
          <button
            key={value}
            className={tab === value ? 'active' : ''}
            aria-pressed={tab === value}
            onClick={() => setTab(value)}
          >
            {value[0].toUpperCase() + value.slice(1)}
          </button>
        ))}
      </div>
      {loading ? (
        <div className="loading-state">
          <LoaderCircle className="spin" />
          Getting your plans together…
        </div>
      ) : error ? (
        <div className="empty-state">
          <p role="alert">{error}</p>
          <button className="button button-secondary" onClick={load}>
            Try again
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="empty-state booking-empty">
          <span className="round-icon">
            <Ticket size={30} />
          </span>
          <h2>
            {tab === 'upcoming'
              ? 'Your calendar has room for a story.'
              : tab === 'past'
                ? 'The memories are still ahead.'
                : 'No cancelled plans here.'}
          </h2>
          <p>
            {tab === 'upcoming'
              ? 'Find an event you love. We’ll save your spot right here.'
              : 'Bookings in this category will appear here.'}
          </p>
          <button className="button button-primary" onClick={onExplore}>
            Explore events <ArrowRight size={17} />
          </button>
        </div>
      ) : (
        <div className="bookings-list">
          {filtered.map((booking) => (
            <article className="booking-card" key={booking.id}>
              <EventArt event={booking.event} />
              <div className="booking-card-body">
                <div className="flex justify-between gap-4">
                  <span className={`status-badge ${booking.status}`}>
                    {booking.status === 'confirmed' ? <Check size={12} /> : null}
                    {booking.status === 'confirmed' ? 'You’re on the list' : 'Cancelled'}
                  </span>
                  <code>#{booking.id.slice(0, 8).toUpperCase()}</code>
                </div>
                <h2>{booking.event.name}</h2>
                <p>
                  <CalendarDays size={15} />
                  {eventDate(booking.event.dateTime, { year: 'numeric' })}
                  <span className="detail-divider">·</span>
                  <Clock3 size={15} />
                  {eventTime(booking.event.dateTime)} IST
                </p>
                <p>
                  <MapPin size={15} />
                  {booking.event.venue}
                </p>
                <div className="booking-card-footer">
                  <strong>
                    {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} <span>·</span>{' '}
                    {formatMoney(booking.totalPrice)}
                  </strong>
                  {canCancel(booking) && (
                    <button
                      onClick={() => {
                        setCancelError('');
                        setCancelling(booking);
                      }}
                    >
                      Cancel booking
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      {cancelling && (
        <Modal title="A change of plans?" onClose={() => setCancelling(null)}>
          <p className="muted mb-6">
            Cancel your {cancelling.tickets} {cancelling.tickets === 1 ? 'ticket' : 'tickets'} for{' '}
            <strong>{cancelling.event.name}</strong>? Your seats will be released for someone else.
            This action cannot be undone.
          </p>
          {cancelError && (
            <p role="alert" className="error-message">
              {cancelError}
            </p>
          )}
          <div className="modal-actions">
            <button className="button button-secondary" onClick={() => setCancelling(null)}>
              Keep my tickets
            </button>
            <button className="button button-danger" disabled={busy} onClick={cancel}>
              {busy ? 'Cancelling…' : 'Cancel booking'}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
