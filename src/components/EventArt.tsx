import { ArrowUpRight, Asterisk, Music2, Sparkles } from 'lucide-react';
import type { Event } from '../types';

export function EventArt({
  event,
  className = '',
}: {
  event: Pick<Event, 'category' | 'name' | 'code'>;
  className?: string;
}) {
  if (event.code === 'EN-JAZZ' || event.code === 'EN-ACOUSTIC')
    return (
      <div className={`event-art photo-art ${className}`}>
        <img
          src="/concert-night.png"
          alt="Amber stage lights over an outdoor concert crowd; illustrative artwork"
        />
        <div className="photo-caption">
          <span>AN EVENING TO REMEMBER</span>
          <strong>
            {event.code === 'EN-JAZZ' ? (
              <>
                jazz, after
                <br />
                <i>hours.</i>
              </>
            ) : (
              <>
                stripped
                <br />
                <i>back.</i>
              </>
            )}
          </strong>
          <Music2 size={26} />
        </div>
      </div>
    );
  if (event.category === 'conference')
    return (
      <div className={`event-art design-art ${className}`}>
        <span className="poster-kicker">GOOD PEOPLE. BIG IDEAS.</span>
        <div className="design-flower">
          <Asterisk strokeWidth={1.3} />
        </div>
        <strong>
          {event.code === 'EN-BUILD' ? (
            <>
              make
              <br />
              <i>it matter.</i>
            </>
          ) : (
            <>
              design
              <br />
              <i>what’s next.</i>
            </>
          )}
        </strong>
        <span className="poster-bottom">
          A MEETING OF CURIOUS MINDS <ArrowUpRight size={18} />
        </span>
      </div>
    );
  if (event.category === 'theatre')
    return (
      <div
        className={`event-art theatre-art ${event.code === 'EN-STORIES' ? 'stories-art' : ''} ${className}`}
      >
        <div className="curtain curtain-left" />
        <div className="curtain curtain-right" />
        <div className="theatre-moon" />
        <Sparkles className="theatre-stars" size={26} strokeWidth={1} />
        <span className="poster-kicker">THE WORLD IS A STAGE</span>
        <strong>
          {event.code === 'EN-STORIES' ? (
            <>
              one night.
              <br />
              <i>many stories.</i>
            </>
          ) : (
            <>
              a little
              <br />
              <i>otherworldly.</i>
            </>
          )}
        </strong>
        <span className="poster-bottom">TAKE YOUR SEAT. LOSE YOURSELF.</span>
      </div>
    );
  if (event.category === 'sports')
    return (
      <div className={`event-art sports-art ${className}`}>
        <span className="poster-kicker">THIS IS YOUR HOME COURT</span>
        <svg className="court-lines" viewBox="0 0 400 230" fill="none" aria-hidden="true">
          <g stroke="currentColor" strokeWidth="2">
            <path d="M-20 230L140 0H480M60 230L195 40H410M180 230L270 105H450M310 230L355 170H430" />
            <ellipse cx="270" cy="105" rx="52" ry="25" transform="rotate(-23 270 105)" />
            <path d="M140 0L470 180M195 40L110 170H430" />
          </g>
        </svg>
        <strong>
          all game.
          <br />
          <i>all heart.</i>
        </strong>
        <span className="poster-bottom">
          THE CITY FINALS <ArrowUpRight size={18} />
        </span>
      </div>
    );
  return (
    <div className={`event-art indie-art ${className}`}>
      <span className="poster-kicker">FRESH AIR. FRESH SOUNDS.</span>
      <div className="indie-sun" />
      <svg
        viewBox="0 0 400 150"
        preserveAspectRatio="none"
        className="indie-hills"
        aria-hidden="true"
      >
        <path fill="#405644" d="M0 100Q70-40 150 80T400 20V150H0Z" />
        <path fill="#244637" d="M0 120Q100 30 210 95T400 70V150H0Z" />
      </svg>
      <strong>
        outside
        <br />
        <i>the ordinary.</i>
      </strong>
      <span className="poster-bottom">A LITTLE LOUDER. A LITTLE CLOSER.</span>
    </div>
  );
}
