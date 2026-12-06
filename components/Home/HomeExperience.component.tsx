'use client';

import { useEffect, useMemo, useState } from 'react';
import { getPublicPortfolio, getPublicPortfolioSnapshot, type PublicPortfolioResponse } from '@/components/api/public';
import { orderArtworks } from '@/utils/artworks';
import type { TableOrder } from '@/interfaces/Portfolio';
import { FooterComponent } from '@/components/Layouts';
import { DeskModeComponent } from './ViewMode/DeskMode.component';

function HomeTableSkeleton() {
  return (
    <main className="table-experience table-experience--loading" id="main-content" aria-busy="true">
      <div className="table-skeleton"><span /><span /><span /><span /></div>
      <div className="table-footer-skeleton"><span /><span /><span /></div>
    </main>
  );
}

export function HomeExperience() {
  const [data, setData] = useState<PublicPortfolioResponse | null>(() => getPublicPortfolioSnapshot());
  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'error'>(() => getPublicPortfolioSnapshot() ? 'ready' : 'loading');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [order, setOrder] = useState<TableOrder>('random');
  const [seed, setSeed] = useState<number | null>(null);
  const [mediumId, setMediumId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getPublicPortfolio()
      .then((next) => {
        if (!active) return;
        setData(next);
        setLoadStatus('ready');
      })
      .catch((error: unknown) => {
        console.error('Unable to load the table:', error);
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

  // Keep the first rendered stack deterministic; randomize before revealing it.
  useEffect(() => { setSeed(Math.floor(Math.random() * 2_147_483_646) + 1); }, []);

  const artworks = useMemo(() => {
    if (!data) return [];
    return orderArtworks(
      data.tableArtworks.filter((art) => !mediumId || art.paintingCategoryIds.includes(mediumId)),
      order,
      seed ?? 0,
    );
  }, [data, mediumId, order, seed]);

  if (!data) {
    if (loadStatus === 'loading') return <HomeTableSkeleton />;
    return (
      <main className="table-experience content-load-error" id="main-content">
        <p>We couldn’t load the gallery.</p>
        <button type="button" onClick={() => { setLoadStatus('loading'); setLoadAttempt((attempt) => attempt + 1); }}>Try again</button>
      </main>
    );
  }

  if (seed === null) return <HomeTableSkeleton />;

  return (
    <main className="table-experience" id="main-content">
      <DeskModeComponent artworks={artworks} arrangementKey={order + ':' + seed + ':' + (mediumId ?? 'all')} />
      <FooterComponent
        order={order}
        mediumId={mediumId}
        mediums={data.mediums}
        onMediumChange={setMediumId}
        onOrderChange={(next) => { setOrder(next); if (next === 'random') setSeed((current) => (current ?? 0) + 1); }}
      />
    </main>
  );
}
