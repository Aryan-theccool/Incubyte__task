import { useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Check,
  Clock3,
  LoaderCircle,
  MapPin,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import type { Booking, Event } from '../types';
import { post } from '../api';
import { eventDate, eventTime, formatMoney, isBookable, messageOf } from '../utils';
import { EventArt } from './EventArt';
import { Modal } from './Modal';
import { TicketQuantity } from './TicketQuantity';

export function BookingModal({
  event,
  onClose,
  onBooked,
  onViewBookings,
}: {
  event: Event;
  onClose: () => void;
  onBooked: () => void;
  onViewBookings: () => void;
}) {
  const [quantity, setQuantity] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [booking, setBooking] = useState<Booking | null>(null);
  async function book() {
    setBusy(true);
    setError('');
    try {
      const data = await post<{ booking: Booking }>(`/events/${event.id}/book`, {
        tickets: quantity,
      });
      setBooking(data.booking);
      onBooked();
    } catch (error) {
      setError(messageOf(error));
      onBooked();
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={booking ? 'You’re going. Make a night of it.' : 'A good plan starts here.'}
      onClose={onClose}
    >
      {booking ? (
        <div className="booking-success">
          <span className="success-icon">
            <Check size={32} />
          </span>
          <p>
            Your tickets are confirmed. No printing, no fuss.
            <br />
            You’ll find everything in My bookings.
          </p>
          <div className="paper-ticket">
            <span className="eyebrow">ENCORE / ADMIT {booking.tickets}</span>
            <h3>{event.name}</h3>
            <p>
              {eventDate(event.dateTime, { weekday: 'short', year: 'numeric' })} ·{' '}
              {eventTime(event.dateTime)} IST
            </p>
            <p>{event.venue}</p>
            <div className="ticket-dash" />
            <div className="flex justify-between gap-3">
              <span>
                {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} ·{' '}
                {formatMoney(booking.totalPrice)}
              </span>
              <Ticket size={20} />
            </div>
            <code>REF {booking.id.slice(0, 8).toUpperCase()}</code>
          </div>
          <button className="button button-primary full" onClick={onViewBookings}>
            Go to my bookings <ArrowRight size={18} />
          </button>
        </div>
      ) : (
        <>
          <EventArt event={event} className="modal-event-art" />
          <div className="event-details">
            <span className="eyebrow">{event.code}</span>
            <h3>{event.name}</h3>
            <p>
              <CalendarDays size={16} />
              {eventDate(event.dateTime, { weekday: 'long', year: 'numeric' })}
            </p>
            <p>
              <Clock3 size={16} />
              {eventTime(event.dateTime)} IST
            </p>
            <p>
              <MapPin size={16} />
              {event.venue}
            </p>
          </div>
          <div className="booking-quantity">
            <div>
              <strong>How many are coming?</strong>
              <small>{event.seatsAvailable} seats available</small>
            </div>
            <TicketQuantity value={quantity} max={event.seatsAvailable} onChange={setQuantity} />
          </div>
          <div className="price-row">
            <span>
              {formatMoney(event.ticketPrice)} × {quantity} {quantity === 1 ? 'ticket' : 'tickets'}
            </span>
            <strong>{formatMoney(event.ticketPrice * quantity)}</strong>
          </div>
          <p className="price-note">No hidden charges. What you see is what you pay.</p>
          {error && (
            <p role="alert" className="error-message">
              {error}
            </p>
          )}
          <button
            className="button button-primary full"
            disabled={busy || !isBookable(event)}
            onClick={book}
          >
            {busy ? (
              <LoaderCircle className="spin" size={18} />
            ) : (
              <>
                Confirm {quantity === 1 ? 'my ticket' : 'my tickets'}
                <ArrowRight size={18} />
              </>
            )}
          </button>
          <p className="safe-note">
            <ShieldCheck size={14} />
            Cancel any time before the event starts.
          </p>
        </>
      )}
    </Modal>
  );
}
