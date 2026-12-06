'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getPublicPortfolio, getPublicPortfolioSnapshot } from '@/components/api/public';



function CvScrollBar({
  scrollRef,
  hasOverflow,
}: {
  scrollRef: React.RefObject<HTMLDivElement | null>;
  hasOverflow: boolean;
}) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const [position, setPosition] = useState(0);
  const dragging = useRef(false);
  const [isDragging, setIsDragging] = useState(false);

  const updateFromScroll = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;
    const max = element.scrollHeight - element.clientHeight;
    setPosition(max > 0 ? element.scrollTop / max : 1);
  }, [scrollRef]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;

    updateFromScroll();
    element.addEventListener('scroll', updateFromScroll, { passive: true });
    const observer = new ResizeObserver(updateFromScroll);
    observer.observe(element);

    return () => {
      element.removeEventListener('scroll', updateFromScroll);
      observer.disconnect();
    };
  }, [scrollRef, updateFromScroll]);

  const seek = useCallback(
    (clientX: number) => {
      const rail = railRef.current;
      const element = scrollRef.current;
      if (!rail || !element) return;

      const rect = rail.getBoundingClientRect();
      const next = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      element.scrollTop = next * (element.scrollHeight - element.clientHeight);
      setPosition(next);
    },
    [scrollRef],
  );

  return (
    <div
      className="artist-cv-scrollbar"
      data-ready={hasOverflow}
      data-dragging={isDragging}
      style={{ '--cv-scroll-position': position } as React.CSSProperties}
    >
      <div
        className="artist-cv-scrollbar__rail"
        ref={railRef}
        role="slider"
        tabIndex={hasOverflow ? 0 : -1}
        aria-label="Artist CV scroll position"
        aria-orientation="horizontal"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(position * 100)}
        onPointerDown={(event) => {
          if (!hasOverflow || event.button !== 0) return;
          dragging.current = true;
          setIsDragging(true);
          event.currentTarget.setPointerCapture(event.pointerId);
          seek(event.clientX);
        }}
        onPointerMove={(event) => {
          if (!dragging.current) return;
          seek(event.clientX);
        }}
        onPointerUp={(event) => {
          dragging.current = false;
          setIsDragging(false);
          if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
          }
        }}
        onPointerCancel={() => {
          dragging.current = false;
          setIsDragging(false);
        }}
        onKeyDown={(event) => {
          const element = scrollRef.current;
          if (!element) return;

          if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
            event.preventDefault();
            element.scrollBy({ top: element.clientHeight * 0.85, behavior: 'smooth' });
          } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
            event.preventDefault();
            element.scrollBy({ top: -element.clientHeight * 0.85, behavior: 'smooth' });
          } else if (event.key === 'Home') {
            event.preventDefault();
            element.scrollTo({ top: 0, behavior: 'smooth' });
          } else if (event.key === 'End') {
            event.preventDefault();
            element.scrollTo({ top: element.scrollHeight, behavior: 'smooth' });
          }
        }}
      >
        <span className="artist-cv-scrollbar__line" aria-hidden="true" />
        <span className="artist-cv-scrollbar__fill" aria-hidden="true" />
        <span className="artist-cv-scrollbar__dot" aria-hidden="true" />
      </div>
    </div>
  );
}

export function ArtistCvExperience() {
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const [hasOverflow, setHasOverflow] = useState(false);
  const [cvText, setCvText] = useState<string | null>(() => getPublicPortfolioSnapshot()?.cv ?? null);
  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'error'>(() => getPublicPortfolioSnapshot() ? 'ready' : 'loading');
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void getPublicPortfolio()
      .then((data) => {
        if (!active) return;
        setCvText(data.cv);
        setLoadStatus('ready');
      })
      .catch((error: unknown) => {
        console.error('Unable to load artist CV:', error);
        if (!active) return;
        if (getPublicPortfolioSnapshot()) {
          setCvText(getPublicPortfolioSnapshot()?.cv ?? '');
          setLoadStatus('ready');
        } else {
          setLoadStatus('error');
        }
      });
    return () => { active = false; };
  }, [loadAttempt]);

  useEffect(() => {
    const element = bodyRef.current;
    if (!element) return;

    const checkOverflow = () => {
      setHasOverflow(element.scrollHeight > element.clientHeight + 1);
    };

    checkOverflow();
    const observer = new ResizeObserver(checkOverflow);
    observer.observe(element);
    return () => observer.disconnect();
  }, [cvText]);

  if (cvText === null) {
    if (loadStatus === 'loading') {
      return (
        <main className="artist-cv-experience artist-cv--loading" id="main-content" aria-busy="true">
          <div className="artist-cv__part">
            <div className="artist-cv__body">
              <div className="artist-cv__title">CV</div>
              <div className="artist-cv-skeleton"><span /><span /><span /><span /><span /></div>
            </div>
          </div>
        </main>
      );
    }
    return (
      <main className="artist-cv-experience content-load-error" id="main-content">
        <p>We couldn’t load the CV.</p>
        <button type="button" onClick={() => { setLoadStatus('loading'); setLoadAttempt((attempt) => attempt + 1); }}>Try again</button>
      </main>
    );
  }

  const paragraphs = cvText.split(/\n\s*\n|\n/).map((text) => text.trim()).filter(Boolean);

  return (
    <main className="artist-cv-experience" id="main-content">
      <div className="artist-cv__part">
        <div className="artist-cv__body" ref={bodyRef} tabIndex={0}>
          <div className="artist-cv__title">CV</div>
          <div className="artist-cv__copy">
            {paragraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        </div>
      </div>

      <CvScrollBar scrollRef={bodyRef} hasOverflow={hasOverflow} />
    </main>
  );
}
