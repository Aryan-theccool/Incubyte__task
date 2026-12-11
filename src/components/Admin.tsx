import { useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  CalendarDays,
  LoaderCircle,
  Pencil,
  Plus,
  Ticket,
  Trash2,
} from 'lucide-react';
import { api, post } from '../api';
import type { Event, Category } from '../types';
import { categoryLabel, eventDate, formatMoney, messageOf } from '../utils';
import { Modal } from './Modal';

interface Props {
  events: Event[];
  onRefresh: () => void;
  notify: (message: string) => void;
}
export function Admin({ events, onRefresh, notify }: Props) {
  const [editing, setEditing] = useState<Event | 'new' | null>(null);
  const [addingSeats, setAddingSeats] = useState<Event | null>(null);
  const [deleting, setDeleting] = useState<Event | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function addSeats(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const seats = Number(new FormData(event.currentTarget).get('seats'));
    try {
      await post(`/events/${addingSeats!.id}/add-seats`, { seats });
      setAddingSeats(null);
      onRefresh();
      notify(`${seats} seats added.`);
    } catch (error) {
      setError(messageOf(error));
    } finally {
      setBusy(false);
    }
  }
  async function remove() {
    setError('');
    setBusy(true);
    try {
      await api(`/events/${deleting!.id}`, { method: 'DELETE' });
      setDeleting(null);
      onRefresh();
      notify('Event deleted.');
    } catch (error) {
      setError(messageOf(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <span className="eyebrow">BEHIND THE SCENES</span>
          <h1>Make something happen.</h1>
          <p>A little planning. A room full of possibilities.</p>
        </div>
        <button className="button button-primary" onClick={() => setEditing('new')}>
          <Plus size={18} />
          Create an event
        </button>
      </div>
      <div className="admin-stats">
        <div>
          <CalendarDays />
          <span>
            Upcoming events<strong>{events.length}</strong>
          </span>
        </div>
        <div>
          <Ticket />
          <span>
            Available seats
            <strong>
              {events.reduce((sum, event) => sum + event.seatsAvailable, 0).toLocaleString('en-IN')}
            </strong>
          </span>
        </div>
        <div>
          <ArrowUpRight />
          <span>
            Your role<strong>Administrator</strong>
          </span>
        </div>
      </div>
      <div className="table-wrap">
        <table>
          <caption className="sr-only">Manage upcoming events</caption>
          <thead>
            <tr>
              <th>Event</th>
              <th>Date · IST</th>
              <th>Price</th>
              <th>Seats</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {events.map((event) => (
              <tr key={event.id}>
                <td>
                  <strong>{event.name}</strong>
                  <small>
                    {event.code} · {categoryLabel[event.category]}
                  </small>
                </td>
                <td>{eventDate(event.dateTime, { year: 'numeric' })}</td>
                <td>{formatMoney(event.ticketPrice)}</td>
                <td>
                  <span className={`seat-pill ${event.seatsAvailable === 0 ? 'sold' : ''}`}>
                    {event.seatsAvailable}
                  </span>
                </td>
                <td>
                  <div className="table-actions">
                    <button
                      className="icon-button"
                      title="Edit event"
                      aria-label={`Edit ${event.name}`}
                      onClick={() => setEditing(event)}
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      className="icon-button"
                      title="Add seats"
                      aria-label={`Add seats to ${event.name}`}
                      onClick={() => {
                        setError('');
                        setAddingSeats(event);
                      }}
                    >
                      <Plus size={18} />
                    </button>
                    <button
                      className="icon-button danger"
                      title="Delete event"
                      aria-label={`Delete ${event.name}`}
                      onClick={() => {
                        setError('');
                        setDeleting(event);
                      }}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {events.length === 0 && (
          <div className="empty-state">
            <CalendarDays size={34} />
            <h3>A clean slate.</h3>
            <p>Create your first event to get things moving.</p>
          </div>
        )}
      </div>
      <p className="admin-note">
        Events with booking history are kept for your records and cannot be deleted. Use “Add seats”
        to release more tickets.
      </p>
      {editing && (
        <EventForm
          event={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            onRefresh();
            notify(editing === 'new' ? 'Your event is live.' : 'Event updated.');
          }}
        />
      )}
      {addingSeats && (
        <Modal title="A little more room." onClose={() => setAddingSeats(null)}>
          <p className="muted mb-6">
            Release more tickets for <strong>{addingSeats.name}</strong>. There are currently{' '}
            {addingSeats.seatsAvailable} seats available.
          </p>
          <form className="form-stack" onSubmit={addSeats}>
            <label>
              Seats to add
              <input
                type="number"
                name="seats"
                min="1"
                max="1000000"
                step="1"
                required
                defaultValue="50"
              />
            </label>
            {error && (
              <p className="error-message" role="alert">
                {error}
              </p>
            )}
            <button className="button button-primary" disabled={busy}>
              {busy ? <LoaderCircle size={18} className="spin" /> : 'Add seats'}
            </button>
          </form>
        </Modal>
      )}
      {deleting && (
        <Modal title="Delete this event?" onClose={() => setDeleting(null)}>
          <p className="muted mb-6">
            “{deleting.name}” will be permanently removed. This cannot be undone. Events with
            bookings cannot be deleted.
          </p>
          {error && (
            <p className="error-message" role="alert">
              {error}
            </p>
          )}
          <div className="modal-actions">
            <button className="button button-secondary" onClick={() => setDeleting(null)}>
              Keep event
            </button>
            <button className="button button-danger" disabled={busy} onClick={remove}>
              {busy ? 'Deleting…' : 'Delete event'}
            </button>
          </div>
        </Modal>
      )}
    </section>
  );
}
function EventForm({
  event,
  onClose,
  onSaved,
}: {
  event: Event | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const localDate = event
    ? new Date(
        new Date(event.dateTime).getTime() - new Date(event.dateTime).getTimezoneOffset() * 60_000,
      )
        .toISOString()
        .slice(0, 16)
    : '';
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const data = Object.fromEntries(new FormData(e.currentTarget));
    const input = {
      code: data.code,
      name: data.name,
      venue: data.venue,
      category: data.category as Category,
      ticketPrice: Number(data.ticketPrice),
      dateTime: new Date(String(data.dateTime)).toISOString(),
      ...(!event ? { seatsAvailable: Number(data.seatsAvailable) } : {}),
    };
    try {
      await api(event ? `/events/${event.id}` : '/events', {
        method: event ? 'PUT' : 'POST',
        body: JSON.stringify(input),
      });
      onSaved();
    } catch (error) {
      setError(messageOf(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={event ? 'Fine-tune the details.' : 'Put a new date on the calendar.'}
      onClose={onClose}
    >
      <form onSubmit={submit} className="form-stack">
        <label>
          Event name
          <input
            name="name"
            required
            maxLength={120}
            defaultValue={event?.name}
            placeholder="Give it a good name"
          />
        </label>
        <div className="form-row">
          <label>
            Event code
            <input
              name="code"
              required
              maxLength={32}
              pattern="[A-Za-z0-9-]+"
              defaultValue={event?.code}
              placeholder="EN-EVENT-01"
            />
          </label>
          <label>
            Category
            <select name="category" defaultValue={event?.category || 'concert'}>
              {Object.entries(categoryLabel).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Venue & city
          <input
            name="venue"
            required
            maxLength={200}
            defaultValue={event?.venue}
            placeholder="The place to be, City"
          />
        </label>
        <label>
          Date & time · your browser’s local timezone
          <input type="datetime-local" name="dateTime" required defaultValue={localDate} />
        </label>
        <div className="form-row">
          <label>
            Ticket price (₹)
            <input
              type="number"
              name="ticketPrice"
              min="0"
              max="10000000"
              step="0.01"
              required
              defaultValue={event?.ticketPrice ?? 0}
            />
          </label>
          {!event && (
            <label>
              Seats available
              <input
                type="number"
                name="seatsAvailable"
                min="0"
                max="1000000"
                step="1"
                required
                defaultValue="100"
              />
            </label>
          )}
        </div>
        {error && (
          <p className="error-message" role="alert">
            {error}
          </p>
        )}
        <button className="button button-primary full" disabled={busy}>
          {busy ? (
            <LoaderCircle size={18} className="spin" />
          ) : event ? (
            'Save changes'
          ) : (
            'Publish event'
          )}
        </button>
      </form>
    </Modal>
  );
}
