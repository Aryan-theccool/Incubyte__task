import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowDownWideNarrow,
  ArrowRight,
  ArrowUpRight,
  Asterisk,
  CalendarDays,
  Check,
  ChevronDown,
  Compass,
  Drama,
  Globe2,
  Heart,
  LoaderCircle,
  LogOut,
  MapPin,
  Menu,
  Mic2,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Ticket,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { api, readSession, saveSession } from './api';
import type { Event as TicketEvent, Filters, Session } from './types';
import { categoryLabel, eventDate, eventTime, formatMoney, isBookable, messageOf } from './utils';
import { AuthModal } from './components/AuthModal';
import { HeroSearch } from './components/HeroSearch';
import { BookingModal } from './components/BookingModal';
import { EventArt } from './components/EventArt';
import { Admin } from './components/Admin';
import { MyBookings } from './components/MyBookings';
import { Modal } from './components/Modal';

const emptyFilters: Filters = {
  q: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};
const categoryTabs = [
  { value: '', name: 'All events', icon: Compass },
  { value: 'concert', name: 'Live music', icon: Mic2 },
  { value: 'theatre', name: 'Theatre & arts', icon: Drama },
  { value: 'conference', name: 'Conferences', icon: Users },
  { value: 'sports', name: 'Sports', icon: Trophy },
];
type Page = 'explore' | 'bookings' | 'admin';

export default function App() {
  const [session, setSession] = useState<Session | null>(readSession);
  const [page, setPage] = useState<Page>('explore');
  const [authOpen, setAuthOpen] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [events, setEvents] = useState<TicketEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [sort, setSort] = useState('date');
  const [selected, setSelected] = useState<TicketEvent | null>(null);
  const [toast, setToast] = useState('');
  const [info, setInfo] = useState<'about' | 'help' | null>(null);
  const eventSection = useRef<HTMLElement>(null);
  const query = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value !== ''),
  ).toString();
  const activeFilters = Object.entries(filters).filter(
    ([key, value]) => key !== 'category' && key !== 'q' && value,
  ).length;
  const featured = events.find((event) => event.code === 'EN-JAZZ') || events.find(isBookable);

  function onSession(value: Session) {
    saveSession(value);
    setSession(value);
    setRefresh((v) => v + 1);
    setToast(`Welcome, ${value.user.name.split(' ')[0]}. Let’s make a plan.`);
  }
  function logout() {
    saveSession(null);
    setSession(null);
    setEvents([]);
    setPage('explore');
    setMobileMenu(false);
    setFilters(emptyFilters);
  }
  function navigate(value: Page) {
    setMobileMenu(false);
    if (value !== 'explore' && !session) {
      setAuthOpen(true);
      return;
    }
    setPage(value);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function explore() {
    setPage('explore');
    if (session) setTimeout(() => eventSection.current?.scrollIntoView({ behavior: 'smooth' }), 30);
    else setAuthOpen(true);
  }
  useEffect(() => {
    const expired = () => {
      logout();
      setAuthOpen(true);
      setToast('Your session has expired. Please sign in again.');
    };
    window.addEventListener('encore:session-expired', expired);
    return () => window.removeEventListener('encore:session-expired', expired);
  }, []);
  useEffect(() => {
    if (toast) {
      const timeout = setTimeout(() => setToast(''), 5000);
      return () => clearTimeout(timeout);
    }
  }, [toast]);
  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    void api<{ user: Session['user'] }>('/auth/me', { signal: controller.signal })
      .then(({ user }) => {
        if (user.role !== session.user.role || user.name !== session.user.name) {
          const updated = { ...session, user };
          saveSession(updated);
          setSession(updated);
        }
      })
      .catch(() => {
        /* Authentication errors are handled by the session-expired event. */
      });
    return () => controller.abort();
  }, [session?.token]);
  useEffect(() => {
    if (!session || page === 'bookings') return;
    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');
    const timeout = setTimeout(() => {
      api<{ events: TicketEvent[] }>(page === 'admin' ? '/events' : `/events/search?${query}`, {
        signal: controller.signal,
      })
        .then((data) => {
          if (active) setEvents(data.events);
        })
        .catch((error) => {
          if (active && !controller.signal.aborted) setError(messageOf(error));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 200);
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timeout);
    };
  }, [session?.token, query, refresh, page]);
  function applySearch() {
    if (!session) setAuthOpen(true);
    else eventSection.current?.scrollIntoView({ behavior: 'smooth' });
  }
  const ordered = [...events].sort((a, b) =>
    sort === 'price-low'
      ? a.ticketPrice - b.ticketPrice
      : sort === 'price-high'
        ? b.ticketPrice - a.ticketPrice
        : Date.parse(a.dateTime) - Date.parse(b.dateTime),
  );

  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <header className="site-header">
        <div className="header-inner">
          <button className="wordmark" aria-label="Encore home" onClick={() => navigate('explore')}>
            <Asterisk className="brand-mark" strokeWidth={2.7} />
            <span>
              encore<span className="brand-dot">.</span>
            </span>
          </button>
          <nav className={mobileMenu ? 'main-nav open' : 'main-nav'} aria-label="Main navigation">
            <button
              className={page === 'explore' ? 'active' : ''}
              onClick={() => navigate('explore')}
            >
              Explore events
            </button>
            <button
              className={page === 'bookings' ? 'active' : ''}
              onClick={() => navigate('bookings')}
            >
              My bookings
            </button>
            {session?.user.role === 'admin' && (
              <button
                className={page === 'admin' ? 'active' : ''}
                onClick={() => navigate('admin')}
              >
                Event studio
              </button>
            )}
          </nav>
          <div className="header-right">
            <span className="country-label">
              <Globe2 size={15} />
              India <span>INR</span>
            </span>
            {session ? (
              <>
                <span className="header-separator" />
                <button
                  className="profile-button"
                  onClick={() => navigate('bookings')}
                  title="My bookings"
                >
                  <span className="avatar">{session.user.name.charAt(0).toUpperCase()}</span>
                  <span>{session.user.name.split(' ')[0]}</span>
                </button>
                <button
                  className="icon-button logout-button"
                  title="Sign out"
                  aria-label="Sign out"
                  onClick={() => {
                    logout();
                    setToast('Signed out. See you at the next one.');
                  }}
                >
                  <LogOut size={17} />
                </button>
              </>
            ) : (
              <button
                className="button button-primary header-signin"
                onClick={() => setAuthOpen(true)}
              >
                Sign in <ArrowUpRight size={16} />
              </button>
            )}
            <button
              className="icon-button mobile-menu-button"
              aria-label={mobileMenu ? 'Close navigation' : 'Open navigation'}
              aria-expanded={mobileMenu}
              onClick={() => setMobileMenu(!mobileMenu)}
            >
              {mobileMenu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
      </header>
      <main id="main" className="main-container">
        {page === 'explore' ? (
          <>
            <section className="hero" aria-labelledby="hero-title">
              <div className="hero-copy">
                <span className="hero-eyebrow">
                  <span className="live-dot" />
                  REAL PEOPLE. REAL EXPERIENCES.
                </span>
                <h1 id="hero-title">
                  Less scrolling.
                  <br />
                  More <em>being there.</em>
                </h1>
                <p>
                  The first note. The final whistle. The standing ovation.
                  <br className="desktop-break" /> Find the moments that stay with you.
                </p>
                <HeroSearch
                  value={filters.q}
                  onChange={(q) => setFilters({ ...filters, q })}
                  onSearch={applySearch}
                  authenticated={Boolean(session)}
                />
                <div className="hero-smallprint">
                  <span className="little-asterisk">✳</span>
                  <span>Go out. Find your people. Come back with a story.</span>
                </div>
              </div>
              <div className="hero-visual">
                <div className="hero-image">
                  <img
                    src="/concert-night.png"
                    alt="An intimate open-air concert glowing under amber stage lights; AI-generated illustrative artwork"
                  />
                  <div className="hero-image-top">
                    <span>
                      <span className="live-dot" /> IN THE SPOTLIGHT
                    </span>
                    <ArrowUpRight size={22} />
                  </div>
                  <div className="hero-image-caption">
                    <span>FOR THE LOVE OF LIVE</span>
                    <h2>
                      Some nights
                      <br />
                      deserve an <i>encore.</i>
                    </h2>
                    <button
                      onClick={() => (session && featured ? setSelected(featured) : explore())}
                    >
                      {featured ? featured.name : 'Find your next live moment'}
                      <ArrowRight size={16} />
                    </button>
                  </div>
                </div>
                <div className="hero-ticket">
                  <span className="ticket-icon">
                    <Ticket size={21} />
                  </span>
                  <div>
                    <strong>A little less ordinary.</strong>
                    <span>Your next great memory is out there.</span>
                  </div>
                  <Asterisk size={25} strokeWidth={1.7} />
                </div>
                <div className="hero-orbit">
                  <span>BE THERE</span>
                  <ArrowDown size={23} />
                </div>
              </div>
            </section>
            <div className="values-strip">
              <span>
                <Ticket size={17} />A ticket to something good
              </span>
              <i />
              <span>
                <ShieldCheck size={17} />
                Simple, secure bookings
              </span>
              <i />
              <span>
                <Heart size={17} />
                Made for the love of going out
              </span>
              <span className="values-signoff">
                Life happens <em>live.</em>
                <Sparkles size={15} />
              </span>
            </div>
            <section className="events-section" ref={eventSection} aria-labelledby="events-title">
              <div className="section-heading">
                <div>
                  <span className="eyebrow">OUT THERE, WAITING FOR YOU</span>
                  <h2 id="events-title">
                    Find your next <em>“you had to be there.”</em>
                  </h2>
                </div>
                <span className="section-side-note">
                  Your kind of plans <ArrowDown size={17} />
                </span>
              </div>
              <div className="event-toolbar">
                <div className="category-tabs" aria-label="Event categories">
                  {categoryTabs.map(({ value, name, icon: Icon }) => (
                    <button
                      key={value}
                      className={filters.category === value ? 'active' : ''}
                      aria-pressed={filters.category === value}
                      onClick={() => {
                        setFilters({ ...filters, category: value });
                        if (!session) setAuthOpen(true);
                      }}
                    >
                      <Icon size={16} />
                      {name}
                    </button>
                  ))}
                </div>
                <button
                  className={`filter-toggle ${filtersOpen || activeFilters ? 'selected' : ''}`}
                  aria-expanded={filtersOpen}
                  onClick={() => setFiltersOpen(!filtersOpen)}
                >
                  <SlidersHorizontal size={16} />
                  Filters{activeFilters > 0 && <span>{activeFilters}</span>}
                </button>
              </div>
              {filtersOpen && (
                <div className="filter-panel">
                  <label>
                    Venue or city
                    <input
                      value={filters.venue}
                      maxLength={200}
                      placeholder="Anywhere in India"
                      onChange={(event) => setFilters({ ...filters, venue: event.target.value })}
                    />
                  </label>
                  <label>
                    From date
                    <input
                      type="date"
                      value={filters.startDate}
                      onChange={(event) =>
                        setFilters({ ...filters, startDate: event.target.value })
                      }
                    />
                  </label>
                  <label>
                    To date
                    <input
                      type="date"
                      value={filters.endDate.slice(0, 10)}
                      onChange={(event) =>
                        setFilters({
                          ...filters,
                          endDate: event.target.value
                            ? `${event.target.value}T23:59:59.999+05:30`
                            : '',
                        })
                      }
                    />
                  </label>
                  <label>
                    Min price (₹)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={filters.minPrice}
                      placeholder="0"
                      onChange={(event) => setFilters({ ...filters, minPrice: event.target.value })}
                    />
                  </label>
                  <label>
                    Max price (₹)
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={filters.maxPrice}
                      placeholder="Any price"
                      onChange={(event) => setFilters({ ...filters, maxPrice: event.target.value })}
                    />
                  </label>
                  <button className="clear-filters" onClick={() => setFilters(emptyFilters)}>
                    Reset all
                  </button>
                </div>
              )}
              {!session ? (
                <div className="guest-discover">
                  <div className="guest-art">
                    <Asterisk size={78} strokeWidth={1} />
                    <Ticket size={52} strokeWidth={1.2} />
                  </div>
                  <span className="eyebrow">SOMETHING GOOD IS AROUND THE CORNER</span>
                  <h3>
                    Your next favourite memory
                    <br />
                    isn’t on your phone.
                  </h3>
                  <p>
                    Sign in to discover live events, save your seat,
                    <br />
                    and give yourself something to look forward to.
                  </p>
                  <button className="button button-primary" onClick={() => setAuthOpen(true)}>
                    Let’s find your thing <ArrowRight size={17} />
                  </button>
                  <small>Free to join. Good times sold separately.</small>
                </div>
              ) : (
                <>
                  <div className="results-bar">
                    <span>
                      {loading
                        ? 'Finding your kind of plans…'
                        : `${ordered.length} ${ordered.length === 1 ? 'event' : 'events'} to look forward to`}
                      {filters.q && (
                        <>
                          {' '}
                          for <strong>“{filters.q}”</strong>
                        </>
                      )}
                      {(filters.q || filters.category || activeFilters > 0) && (
                        <button className="reset-link" onClick={() => setFilters(emptyFilters)}>
                          Clear filters <X size={12} />
                        </button>
                      )}
                    </span>
                    <label className="sort-label">
                      <ArrowDownWideNarrow size={15} />
                      <select
                        aria-label="Sort events"
                        value={sort}
                        onChange={(event) => setSort(event.target.value)}
                      >
                        <option value="date">Soonest first</option>
                        <option value="price-low">Price: low to high</option>
                        <option value="price-high">Price: high to low</option>
                      </select>
                      <ChevronDown size={13} />
                    </label>
                  </div>
                  {loading ? (
                    <div className="event-grid" aria-busy="true" aria-label="Loading events">
                      {[1, 2, 3].map((i) => (
                        <div className="skeleton-card" key={i}>
                          <div />
                          <span />
                          <span />
                          <span />
                        </div>
                      ))}
                    </div>
                  ) : error ? (
                    <div className="empty-state">
                      <p role="alert">{error}</p>
                      <button
                        className="button button-secondary"
                        onClick={() => setRefresh((v) => v + 1)}
                      >
                        Try again
                      </button>
                    </div>
                  ) : ordered.length === 0 ? (
                    <div className="empty-state">
                      <Search size={35} />
                      <h3>No plans found. Yet.</h3>
                      <p>Try a different search or give those filters a little breathing room.</p>
                      <button
                        className="button button-secondary"
                        onClick={() => setFilters(emptyFilters)}
                      >
                        Show all events
                      </button>
                    </div>
                  ) : (
                    <div className="event-grid">
                      {ordered.map((event) => (
                        <EventCard event={event} key={event.id} onBook={() => setSelected(event)} />
                      ))}
                    </div>
                  )}
                </>
              )}
            </section>
            <section className="bottom-banner">
              <div>
                <span className="eyebrow">THE BEST PLANS AREN’T ALWAYS PLANNED.</span>
                <h2>
                  Make room for <em>a little more life.</em>
                </h2>
                <p>A new sound. A different crowd. A story you didn’t see coming.</p>
              </div>
              <button className="banner-arrow" aria-label="Explore events" onClick={explore}>
                <ArrowUpRight size={32} />
              </button>
              <Asterisk className="banner-asterisk" size={145} strokeWidth={1.1} />
            </section>
          </>
        ) : page === 'bookings' && session ? (
          <MyBookings
            onExplore={explore}
            onRefresh={() => setRefresh((v) => v + 1)}
            notify={setToast}
          />
        ) : session?.user.role === 'admin' ? (
          <>
            {loading ? (
              <div className="loading-state">
                <LoaderCircle className="spin" />
                Opening the studio…
              </div>
            ) : error ? (
              <div className="empty-state">
                <p role="alert">{error}</p>
                <button
                  className="button button-secondary"
                  onClick={() => setRefresh((v) => v + 1)}
                >
                  Try again
                </button>
              </div>
            ) : (
              <Admin events={events} onRefresh={() => setRefresh((v) => v + 1)} notify={setToast} />
            )}
          </>
        ) : null}
      </main>
      <footer className="site-footer">
        <div className="footer-inner">
          <div>
            <button className="wordmark footer-wordmark" onClick={() => navigate('explore')}>
              <Asterisk className="brand-mark" strokeWidth={2.7} />
              <span>
                encore<span className="brand-dot">.</span>
              </span>
            </button>
            <span className="footer-tagline">For the moments that stay.</span>
          </div>
          <div className="footer-links">
            <button onClick={() => setInfo('about')}>A little about us</button>
            <button onClick={() => setInfo('help')}>Need a hand?</button>
            <span>© {new Date().getFullYear()} Encore</span>
          </div>
        </div>
        <div className="footer-bottom">
          <span>Made for going out, not missing out.</span>
          <span>All event times in IST · Prices in INR</span>
        </div>
      </footer>
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} onSession={onSession} />}
      {selected && (
        <BookingModal
          event={selected}
          onClose={() => setSelected(null)}
          onBooked={() => setRefresh((v) => v + 1)}
          onViewBookings={() => {
            setSelected(null);
            navigate('bookings');
          }}
        />
      )}
      {info && (
        <Modal
          title={info === 'about' ? 'For the love of being there.' : 'A little help, right here.'}
          onClose={() => setInfo(null)}
        >
          {info === 'about' ? (
            <div className="info-copy">
              <p>
                Encore is a small event-booking project with a simple idea: the best moments happen
                when you show up.
              </p>
              <p>
                Browse live music, theatre, conferences and sports across India. Pick an event,
                choose your tickets, and get back to looking forward to it.
              </p>
              <p className="muted">
                Built for the Incubyte Event Ticket Booking assessment. Events are sample listings,
                not real offers. No payments are collected. The concert image is AI-generated
                illustrative artwork; it does not depict a listed event.
              </p>
            </div>
          ) : (
            <div className="info-copy">
              <h3>Where are my tickets?</h3>
              <p>
                Sign in and open My bookings. Every confirmed booking has its own reference number,
                date and ticket count.
              </p>
              <h3>Can I change my plans?</h3>
              <p>
                You can cancel a confirmed booking any time before the event starts. Your tickets
                return to the available seats immediately. To change the number of tickets, cancel
                and book again, subject to availability.
              </p>
              <h3>What about payments?</h3>
              <p>
                This is an assessment project. Prices are recorded for your booking, but no money is
                charged and no card details are requested.
              </p>
              <h3>Running the demo?</h3>
              <p>
                Run the seed command before using the demo sign-in. Administrator credentials are
                configured locally; public registration always creates a regular user.
              </p>
            </div>
          )}
        </Modal>
      )}
      {toast && (
        <div role="status" className="toast">
          <span>
            <Check size={16} />
          </span>
          {toast}
          <button aria-label="Dismiss notification" onClick={() => setToast('')}>
            <X size={16} />
          </button>
        </div>
      )}
    </>
  );
}
function EventCard({ event, onBook }: { event: TicketEvent; onBook: () => void }) {
  const available = isBookable(event);
  return (
    <article className={`event-card ${!available ? 'event-unavailable' : ''}`}>
      <div className="card-art-wrap">
        <EventArt event={event} />
        <span className="category-badge">{categoryLabel[event.category]}</span>
        {event.seatsAvailable === 0 ? (
          <span className="availability sold-out">SOLD OUT</span>
        ) : event.seatsAvailable <= 25 ? (
          <span className="availability selling-fast">
            <span className="live-dot" />
            FILLING FAST
          </span>
        ) : null}
      </div>
      <div className="event-card-content">
        <div className="event-card-date">
          <CalendarDays size={14} />
          {eventDate(event.dateTime, { weekday: 'short' })}
          <span>·</span>
          {eventTime(event.dateTime)}
        </div>
        <h3>
          <button onClick={onBook} disabled={!available}>
            {event.name}
          </button>
        </h3>
        <p className="event-venue">
          <MapPin size={14} />
          <span>{event.venue}</span>
        </p>
        <div className="event-card-bottom">
          <div>
            <strong>{formatMoney(event.ticketPrice)}</strong>
            <span>{event.ticketPrice === 0 ? 'Good ideas, on the house' : 'per person'}</span>
          </div>
          <button className="book-button" disabled={!available} onClick={onBook}>
            {available ? 'Book a spot' : event.seatsAvailable === 0 ? 'Sold out' : 'Event started'}
            {available && <ArrowUpRight size={16} />}
          </button>
        </div>
      </div>
    </article>
  );
}
