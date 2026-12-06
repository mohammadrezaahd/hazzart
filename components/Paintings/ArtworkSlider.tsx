'use client';

import Image from 'next/image';
import { useEffect, useMemo, useState } from 'react';
import { ReusableSlider } from '@/components/Slider';
import type { Artwork } from '@/interfaces/Portfolio';

interface ArtworkSliderProps {
  items: Artwork[];
  ariaLabel?: string;
  infinite?: boolean;
}

function hasStoredDimensions(artwork: Artwork) {
  return Number.isFinite(artwork.image.width)
    && Number.isFinite(artwork.image.height)
    && artwork.image.width > 1
    && artwork.image.height > 1;
}

function getStoredRatio(artwork: Artwork) {
  const ratio = artwork.image.width / artwork.image.height;
  const rotated = Math.abs(artwork.image.rotate ?? 0) % 180 === 90;
  return rotated ? 1 / ratio : ratio;
}

function PaintingSliderSkeleton() {
  return (
    <div className="artwork-slider artwork-slider--loading" aria-label="Loading paintings" aria-busy="true">
      <div className="artwork-slider-skeleton">
        <span />
        <span />
        <span />
        <span />
      </div>
    </div>
  );
}

export function ArtworkSlider({ items, ariaLabel = 'Paintings', infinite = true }: ArtworkSliderProps) {
  const [ratios, setRatios] = useState<Record<string, number>>({});

  useEffect(() => {
    let active = true;
    const missing = items.filter((artwork) => !hasStoredDimensions(artwork));
    if (!missing.length) return;

    const loaders = missing.map((artwork) => new Promise<[string, number] | null>((resolve) => {
      const loader = new window.Image();
      loader.decoding = 'async';
      loader.fetchPriority = 'low';
      loader.onload = () => {
        if (loader.naturalWidth > 0 && loader.naturalHeight > 0) {
          const rotated = Math.abs(artwork.image.rotate ?? 0) % 180 === 90;
          const ratio = loader.naturalWidth / loader.naturalHeight;
          resolve([artwork.id, rotated ? 1 / ratio : ratio]);
        } else {
          resolve(null);
        }
      };
      loader.onerror = () => resolve(null);
      loader.src = '/_next/image?url=' + encodeURIComponent(artwork.image.src) + '&w=384&q=95';
    }));

    const timeout = window.setTimeout(() => {
      if (!active) return;
      active = false;
      setRatios((current) => {
        const next = { ...current };
        missing.forEach((artwork) => {
          if (!next[artwork.id]) next[artwork.id] = artwork.table.aspectRatio || 0.75;
        });
        return next;
      });
    }, 8000);

    void Promise.all(loaders).then((loaded) => {
      if (!active) return;
      window.clearTimeout(timeout);
      setRatios((current) => {
        const next = { ...current };
        loaded.forEach((entry) => {
          if (entry) next[entry[0]] = entry[1];
        });
        missing.forEach((artwork) => {
          if (!next[artwork.id]) next[artwork.id] = artwork.table.aspectRatio || 0.75;
        });
        return next;
      });
    });

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [items]);

  const ratiosReady = items.every((artwork) => (
    hasStoredDimensions(artwork) || Number.isFinite(ratios[artwork.id]) && ratios[artwork.id] > 0
  ));

  const getRatio = useMemo(
    () => (artwork: Artwork) => {
      if (hasStoredDimensions(artwork)) return getStoredRatio(artwork);
      return ratios[artwork.id] ?? artwork.table.aspectRatio ?? 0.75;
    },
    [ratios],
  );

  if (!ratiosReady) return <PaintingSliderSkeleton />;

  return (
    <ReusableSlider
      items={items}
      ariaLabel={ariaLabel}
      className="artwork-slider"
      slideClassName="artwork-slider__slide"
      infinite={infinite}
      emptyMessage="No paintings in this category yet."
      getItemId={artwork => artwork.id}
      getSlideAspectRatio={getRatio}
      getSlideA11yLabel={artwork => `${artwork.title}, ${artwork.year}`}
      renderSlide={(artwork, index) => {
        const toggleAlternate = (element: HTMLSpanElement) => {
          const isAlternate = element.classList.toggle('is-alternate');
          element.setAttribute('aria-pressed', String(isAlternate));
        };
        return (
          <span
            className="artwork-slider__image artwork-slider__image-toggle"
            role="button"
            tabIndex={0}
            aria-label={`Toggle alternate image for ${artwork.title}`}
            aria-pressed="false"
            onClick={event => {
              event.preventDefault();
              event.stopPropagation();
              toggleAlternate(event.currentTarget);
            }}
            onKeyDown={event => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                event.stopPropagation();
                toggleAlternate(event.currentTarget);
              }
            }}
            style={{
              transform: artwork.image.flipX ? 'scaleX(-1)' : undefined,
              pointerEvents: 'auto',
            }}
          >
            <Image
              className={`artwork-slider__primary-image ${Math.abs(artwork.image.rotate ?? 0) % 180 === 90 ? 'artwork-slider__image--rotated' : ''}`}
              src={artwork.image.src}
              alt={artwork.image.alt}
              fill
              sizes="(max-width: 767px) 78vw, 46vw"
              priority={index < 2}
              quality={95}
              draggable={false}
            />
            <Image
              className={`artwork-slider__hover-image ${Math.abs(artwork.hoverImage.rotate ?? 0) % 180 === 90 ? 'artwork-slider__image--rotated' : ''}`}
              src={artwork.hoverImage.src}
              alt={artwork.hoverImage.alt}
              fill
              sizes="(max-width: 767px) 78vw, 46vw"
              quality={95}
              loading="lazy"
              draggable={false}
              aria-hidden
            />
          </span>
        );
      }}
    />
  );
}
