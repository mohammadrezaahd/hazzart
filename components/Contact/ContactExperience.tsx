'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getPublicPortfolio, getPublicPortfolioSnapshot, type PublicPortfolioResponse } from '@/components/api/public';

function ContactSkeleton() {
  return (
    <main className="contact-experience contact-experience--loading" id="main-content" aria-busy="true">
      <section className="contact-content">
        <h1 className="contact-title">Contact</h1>
        <div className="contact-skeleton"><span /><span /><span /><span /></div>
      </section>
      <footer className="contact-socials"><span className="contact-socials-label">Me, Elsewhere:</span><div className="contact-skeleton__socials"><i /><i /><i /></div></footer>
    </main>
  );
}

export function ContactExperience() {
  const [data, setData] = useState<PublicPortfolioResponse | null>(() => getPublicPortfolioSnapshot());
  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'error'>(() => getPublicPortfolioSnapshot() ? 'ready' : 'loading');
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    void getPublicPortfolio()
      .then((next) => {
        if (!active) return;
        setData(next);
        setLoadStatus('ready');
      })
      .catch((error: unknown) => {
        console.error('Unable to load contact details:', error);
        if (!active) return;
        const snapshot = getPublicPortfolioSnapshot();
        if (snapshot) {
          setData(snapshot);
          setLoadStatus('ready');
        } else {
          setLoadStatus('error');
        }
      });
    return () => { active = false; };
  }, [loadAttempt]);

  if (!data) {
    if (loadStatus === 'loading') return <ContactSkeleton />;
    return (
      <main className="contact-experience content-load-error" id="main-content">
        <p>We couldn’t load the contact details.</p>
        <button type="button" onClick={() => { setLoadStatus('loading'); setLoadAttempt((attempt) => attempt + 1); }}>Try again</button>
      </main>
    );
  }

  const paragraphs = data.contact.split(/\n\s*\n|\n/).map((text) => text.trim()).filter(Boolean);
  return (
    <main className="contact-experience" id="main-content">
      <section className="contact-content" aria-labelledby="contact-title">
        <h1 id="contact-title" className="contact-title">Contact</h1>
        <div className="contact-body">{paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>
      </section>
      <footer className="contact-socials">
        <span className="contact-socials-label">Me, Elsewhere:</span>
        <div className="contact-socials-list">
          {data.socials.map((social) => (
            <Link key={social.id} href={social.url} target="_blank" rel="noreferrer" aria-label={social.name} className="contact-social-link">
              <span className="contact-social-svg" aria-hidden="true" dangerouslySetInnerHTML={{ __html: social.iconSvg }} />
            </Link>
          ))}
        </div>
      </footer>
    </main>
  );
}
