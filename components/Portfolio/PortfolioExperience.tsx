'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist/types/src/display/api';
import type { PageFlip } from 'page-flip/dist/js/page-flip.module.js';

function PageSkeleton() {
  return (
    <div className="portfolio-page portfolio-page--loading" aria-label="Loading portfolio page" aria-busy="true">
      <div className="portfolio-page__skeleton" />
    </div>
  );
}

function EmptyPage() {
  return <div className="portfolio-page portfolio-page--empty" aria-label="Empty portfolio page" />;
}

function playPageTurnSound() {
  try {
    const AudioContextClass = window.AudioContext || (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    const duration = 0.24;
    const buffer = context.createBuffer(1, Math.floor(context.sampleRate * duration), context.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let index = 0; index < channel.length; index += 1) {
      const fade = Math.pow(1 - index / channel.length, 2);
      channel[index] = (Math.random() * 2 - 1) * fade;
    }

    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = buffer;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, context.currentTime);
    filter.frequency.exponentialRampToValueAtTime(650, context.currentTime + duration);
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.linearRampToValueAtTime(0.075, context.currentTime + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);
    source.start();
    source.stop(context.currentTime + duration);
    source.onended = () => { void context.close(); };
  } catch {
    // Sound is an enhancement; page navigation must still work if audio is unavailable.
  }
}

function ArrowButton({ direction, onClick, disabled, mobile = false }: {
  direction: 'previous' | 'next';
  onClick: () => void;
  disabled: boolean;
  mobile?: boolean;
}) {
  const size = mobile ? 35 : 45;

  return (
    <button
      type="button"
      className={'portfolio-arrow portfolio-arrow--' + direction}
      onClick={onClick}
      disabled={disabled}
      aria-label={direction === 'previous' ? 'Previous pages' : 'Next pages'}
    >
      <Image className="portfolio-arrow__raised" src="/portfolio/arrow-previous.svg" alt="" width={size} height={size} />
      <Image className="portfolio-arrow__pressed" src="/portfolio/arrow-next.svg" alt="" width={size} height={size} />
    </button>
  );
}

export function PortfolioExperience() {
  const bookRef = useRef<HTMLDivElement | null>(null);
  const pageFlipRef = useRef<PageFlip | null>(null);
  const [pdfSource, setPdfSource] = useState<{ id: string; name: string; url: string } | null>(null);
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [pageImages, setPageImages] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [isMobile, setIsMobile] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    const loadActivePdf = async () => {
      try {
        const response = await fetch('/api/public/portfolio-pdf', { cache: 'no-cache' });
        if (!response.ok) throw new Error('Unable to load PDF metadata.');

        const payload = await response.json() as {
          pdf: { id: string; name: string; url: string } | null;
        };

        if (cancelled) return;
        if (!payload.pdf) {
          setError('The portfolio PDF has not been published yet.');
          setIsLoading(false);
          return;
        }

        setPdfSource(payload.pdf);
      } catch (loadError) {
        if (cancelled) return;
        console.error('Unable to load active portfolio PDF:', loadError);
        setError('The portfolio PDF could not be loaded. Please try again later.');
        setIsLoading(false);
      }
    };

    void loadActivePdf();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(max-width: 899px)');
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    if (!pdfSource) return;

    let cancelled = false;
    let loadingTask: { promise: Promise<PDFDocumentProxy>; destroy: () => Promise<void> } | null = null;
    setPdf(null);
    setPageImages([]);
    setError('');
    setIsLoading(true);

    const loadPdf = async () => {
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
      if (cancelled) return;
      pdfjs.GlobalWorkerOptions.workerSrc = '/portfolio/pdf.worker.min.mjs';

      const response = await fetch(pdfSource.url, { cache: 'force-cache' });
      if (!response.ok) throw new Error('Unable to download the active portfolio PDF.');
      const pdfData = new Uint8Array(await response.arrayBuffer());

      loadingTask = pdfjs.getDocument({
        data: pdfData,
        standardFontDataUrl: '/portfolio/standard_fonts/',
        cMapUrl: '/portfolio/cmaps/',
        cMapPacked: true,
      });
      const loadedPdf = await loadingTask.promise;
      const renderedPages: string[] = [];

      for (let pageNumber = 1; pageNumber <= loadedPdf.numPages; pageNumber += 1) {
        if (cancelled) return;
        const page = await loadedPdf.getPage(pageNumber);
        const baseViewport = page.getViewport({ scale: 1 });
        // Render at 3x the PageFlip display size for crisp text and artwork on
        // high-DPI screens and when the page is visually scaled during a flip.
        const renderMultiplier = 3;
        const scale = Math.min(
          (543 * renderMultiplier) / baseViewport.width,
          (768 * renderMultiplier) / baseViewport.height,
        );
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const context = canvas.getContext('2d', { alpha: false });
        if (!context) throw new Error('Unable to create a PDF page canvas.');
        const renderTask: RenderTask = page.render({ canvas, canvasContext: context, viewport });
        await renderTask.promise;
        if (cancelled) return;
        // PNG keeps fine typography, line art, and gradients free from JPEG artifacts.
        renderedPages.push(canvas.toDataURL('image/png'));
        canvas.width = 0;
        canvas.height = 0;
      }

      if (cancelled) return;
      setPdf(loadedPdf);
      setPageImages(renderedPages);
      setCurrentPage(1);
      setIsLoading(false);
    };

    void loadPdf().catch((loadError: unknown) => {
      if (cancelled) return;
      console.error('Unable to open portfolio PDF:', loadError);
      setError('This PDF could not be opened. Please contact the administrator.');
      setIsLoading(false);
    });

    return () => {
      cancelled = true;
      if (loadingTask) void loadingTask.destroy();
    };
  }, [pdfSource]);

  useEffect(() => {
    if (!pageImages.length || !bookRef.current) return;

    let cancelled = false;
    const initializeBook = async () => {
      const { PageFlip: PageFlipConstructor } = await import('page-flip/dist/js/page-flip.module.js');
      if (cancelled || !bookRef.current) return;

      if (pageFlipRef.current) {
        pageFlipRef.current.updateFromImages(pageImages);
        pageFlipRef.current.turnToPage(0);
        setCurrentPage(1);
        return;
      }

      bookRef.current.replaceChildren();
      const instance = new PageFlipConstructor(bookRef.current, {
        width: 543,
        height: 768,
        size: 'stretch',
        minWidth: 260,
        maxWidth: 543,
        minHeight: 368,
        maxHeight: 768,
        drawShadow: true,
        maxShadowOpacity: 0.32,
        flippingTime: 900,
        usePortrait: true,
        startPage: 0,
        startZIndex: 0,
        autoSize: true,
        showCover: false,
        mobileScrollSupport: false,
        clickEventForward: false,
        useMouseEvents: true,
        swipeDistance: 28,
        showPageCorners: true,
        disableFlipByClick: false,
      });

      instance.on('flip', (event) => {
        setCurrentPage(Number(event.data) + 1);
        playPageTurnSound();
      });
      instance.on('changeOrientation', () => {
        setCurrentPage(instance.getCurrentPageIndex() + 1);
      });
      instance.loadFromImages(pageImages);
      pageFlipRef.current = instance;
    };

    void initializeBook().catch((initializationError: unknown) => {
      console.error('Unable to initialize portfolio page flip:', initializationError);
      setError('The page-turn preview could not be initialized.');
    });

    return () => { cancelled = true; };
  }, [pageImages]);

  useEffect(() => () => {
    if (pageFlipRef.current) {
      pageFlipRef.current.off('flip');
      pageFlipRef.current.off('changeOrientation');
      pageFlipRef.current.destroy();
      pageFlipRef.current = null;
    }
  }, []);

  const pageCount = pdf?.numPages ?? 0;
  const maxPageStart = isMobile ? pageCount : pageCount % 2 === 0 ? Math.max(1, pageCount - 1) : pageCount;
  const canGoPrevious = Boolean(pdf && currentPage > 1);
  const canGoNext = Boolean(pdf && currentPage < maxPageStart);

  const turnPage = useCallback((direction: 'next' | 'previous') => {
    const book = pageFlipRef.current;
    if (!book) return;
    if (direction === 'next') {
      book.flipNext('top');
      return;
    }

    // Read the engine index directly; React state can lag behind the flip event.
    if (book.getCurrentPageIndex() > 0) book.flipPrev('top');
  }, []);

  const firstVisiblePage = pdf ? String(currentPage).padStart(2, '0') : '01';
  const lastVisiblePage = pdf ? String(Math.min(currentPage + (isMobile ? 0 : 1), pageCount)).padStart(2, '0') : '02';
  const progress = pageCount > 1 ? (currentPage - 1) / (pageCount - 1) : 0;

  return (
    <main className="portfolio-experience" id="main-content">
      <section className="portfolio-book-stage" aria-label="Portfolio book preview">
        <div className="portfolio-book-window">
          <div className="portfolio-mobile-title">Portfolio</div>
          <div className="portfolio-spread" ref={bookRef} aria-live="polite">
            {pageImages.length ? null : isMobile
              ? isLoading ? <PageSkeleton /> : <EmptyPage />
              : isLoading ? <><PageSkeleton /><PageSkeleton /></> : <><EmptyPage /><EmptyPage /></>}
          </div>
          <div className="portfolio-mobile-controls">
            <div className="portfolio-mobile-progress">
              <div className="portfolio-mobile-progress__track">
                <i style={{ left: `calc(6.5px + ${progress * 100}% - ${progress * 13}px)` }} />
              </div>
              <span>{firstVisiblePage}-{lastVisiblePage}</span>
            </div>
            <ArrowButton direction="previous" onClick={() => turnPage('previous')} disabled={!canGoPrevious} mobile />
            <ArrowButton direction="next" onClick={() => turnPage('next')} disabled={!canGoNext} mobile />
          </div>
        </div>
        <ArrowButton direction="previous" onClick={() => turnPage('previous')} disabled={!canGoPrevious} />
        <ArrowButton direction="next" onClick={() => turnPage('next')} disabled={!canGoNext} />
        <div className="portfolio-pagination" aria-label={'Pages ' + firstVisiblePage + ' to ' + lastVisiblePage}>
          <div className="portfolio-pagination__track">
            <Image src="/portfolio/progress-line.svg" alt="" width={1023} height={1} />
            <span className="portfolio-pagination__dot" style={{ left: (progress * 100) + '%' }} />
          </div>
          <span className="portfolio-pagination__count">{firstVisiblePage}-{lastVisiblePage}</span>
        </div>
      </section>

      {(isLoading || error) && (
        <div className={'portfolio-feedback' + (error ? ' is-error' : '')} role="status">
          {isLoading ? 'Preparing PDF preview…' : error}
        </div>
      )}
    </main>
  );
}
