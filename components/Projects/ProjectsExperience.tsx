'use client';

import Image from 'next/image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { getPublicPortfolio, getPublicPortfolioSnapshot, type PublicPortfolioResponse } from '@/components/api/public';
import { ReusableSlider } from '@/components/Slider';
import { getProjectImageRatio } from '@/utils/projects';
import { ProjectDetail } from './ProjectDetail';

function hasStoredDimensions(image: { width: number; height: number }) {
  return Number.isFinite(image.width) && Number.isFinite(image.height) && image.width > 1 && image.height > 1;
}

function ProjectsPageSkeleton() {
  return (
    <main className="projects-experience projects-experience--loading" id="main-content" aria-busy="true">
      <div className="projects-detail-skeleton"><span /><i /><i /><i /></div>
      <div className="projects-slider-skeleton"><span /><span /><span /></div>
    </main>
  );
}

function ProjectsLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="projects-experience projects-load-error" id="main-content">
      <p>We couldn’t load the projects.</p>
      <button type="button" onClick={onRetry}>Try again</button>
    </main>
  );
}

export function ProjectsExperience() {
  const [data, setData] = useState<PublicPortfolioResponse | null>(() => getPublicPortfolioSnapshot());
  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'error'>(() => getPublicPortfolioSnapshot() ? 'ready' : 'loading');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [projectIndex, setProjectIndex] = useState(0);
  const [boundaryDirection, setBoundaryDirection] = useState<'previous' | 'next' | null>(null);
  const [imageRatios, setImageRatios] = useState<Record<string, number>>({});
  const wheelRoot = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let active = true;
    void getPublicPortfolio()
      .then((next) => {
        if (!active) return;
        setData(next);
        setProjectIndex(0);
        setLoadStatus('ready');
      })
      .catch((error: unknown) => {
        console.error('Unable to load projects:', error);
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

  const projects = Array.isArray(data?.projects) ? data.projects : [];
  const project = projects[projectIndex] ?? projects[0];
  const images = useMemo(
    () => Array.isArray(project?.images) ? project.images.filter((image) => typeof image?.src === 'string' && image.src.length > 0) : [],
    [project],
  );

  useEffect(() => {
    if (!project || !images.length) return;

    let active = true;
    const missing = images.filter((image) => !hasStoredDimensions(image));
    if (!missing.length) return;

    const loaders = missing.map((image) => new Promise<[string, number] | null>((resolve) => {
      const loader = new window.Image();
      loader.decoding = 'async';
      loader.fetchPriority = 'low';
      loader.onload = () => {
        if (loader.naturalWidth > 0 && loader.naturalHeight > 0) {
          resolve([image.src, loader.naturalWidth / loader.naturalHeight]);
        } else {
          resolve(null);
        }
      };
      loader.onerror = () => resolve(null);
      loader.src = '/_next/image?url=' + encodeURIComponent(image.src) + '&w=384&q=95';
    }));

    const timeout = window.setTimeout(() => {
      if (!active) return;
      active = false;
      setImageRatios((current) => {
        const next = { ...current };
        missing.forEach((image) => {
          if (!next[image.src]) next[image.src] = getProjectImageRatio(image);
        });
        return next;
      });
    }, 8000);

    void Promise.all(loaders).then((loaded) => {
      if (!active) return;
      window.clearTimeout(timeout);
      setImageRatios((current) => {
        const next = { ...current };
        loaded.forEach((entry) => {
          if (entry) next[entry[0]] = entry[1];
        });
        missing.forEach((image) => {
          if (!next[image.src]) next[image.src] = getProjectImageRatio(image);
        });
        return next;
      });
    });

    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [images, project, project?.id]);

  const ratiosReady = images.every((image) => (
    hasStoredDimensions(image) || Number.isFinite(imageRatios[image.src]) && imageRatios[image.src] > 0
  ));

  const getRatio = useMemo(
    () => (image: (typeof images)[number]) => imageRatios[image.src] ?? getProjectImageRatio(image),
    [imageRatios],
  );

  useEffect(() => {
    if (!boundaryDirection) return;
    const timer = window.setTimeout(() => setBoundaryDirection(null), 900);
    return () => window.clearTimeout(timer);
  }, [boundaryDirection]);

  if (!data) {
    if (loadStatus === 'loading') return <ProjectsPageSkeleton />;
    return <ProjectsLoadError onRetry={() => { setLoadStatus('loading'); setLoadAttempt((attempt) => attempt + 1); }} />;
  }

  if (!project) {
    return <main className="projects-experience" id="main-content" ref={wheelRoot}><p className="paintings-empty">No projects added yet.</p></main>;
  }

  const handleEdgeCommit = ({ direction }: { direction: 'previous' | 'next' }) => {
    const nextIndex = direction === 'next' ? projectIndex + 1 : projectIndex - 1;
    if (nextIndex >= 0 && nextIndex < projects.length) {
      setBoundaryDirection(null);
      setProjectIndex(nextIndex);
      return;
    }
    setBoundaryDirection(direction);
  };

  return (
    <main className={'projects-experience' + (boundaryDirection ? ' projects-experience--boundary-' + boundaryDirection : '')} id="main-content" ref={wheelRoot}>
      <div key={project.id} className="projects-scene">
        <ProjectDetail project={project} />
        {ratiosReady ? (
          <ReusableSlider
            items={images}
            ariaLabel={project.name + ' images'}
            className={"projects-slider" + (projectIndex === 0 ? " projects-slider--no-previous" : "") + (projectIndex === projects.length - 1 ? " projects-slider--no-next" : "")}
            infinite={false}
            wheelRoot={wheelRoot}
            animateEntrance={false}
            allowEdgeWithoutOverflow
            emptyMessage="No images added yet."
            pagination={{ enabled: true, ariaLabel: project.name + ' images', getLabel: (image, index) => image.caption ?? ('Image ' + (index + 1)) }}
            edgeOverflow={{ enabled: !boundaryDirection, chargeWheelDistance: 560, touchDistance: 180, releaseDelay: 1400, onCommit: handleEdgeCommit }}
            getItemId={image => image.src}
            getSlideAspectRatio={getRatio}
            getSlideA11yLabel={(image, index) => image.caption ?? ('Image ' + (index + 1))}
            renderSlide={(image, index) => (
              <span className="projects-piece">
                <span className="projects-piece__image">
                  <Image
                    src={image.src}
                    alt={image.alt}
                    fill
                    sizes="(max-width: 899px) 62vw, 36vw"
                    priority={index < 2}
                    quality={95}
                    draggable={false}
                  />
                </span>
              </span>
            )}
          />
        ) : (
          <div className="projects-slider projects-slider--loading" aria-label="Loading project images" aria-busy="true">
            <div className="projects-slider-skeleton"><span /><span /><span /></div>
          </div>
        )}
      </div>
      {boundaryDirection && <p className={'projects-boundary-message projects-boundary-message--' + boundaryDirection} role="status" aria-live="polite">{boundaryDirection === 'previous' ? 'No previous project' : 'No next project'}</p>}
    </main>
  );
}
