"use client";

import { useEffect, useMemo, useState } from "react";
import { getPublicPortfolio, getPublicPortfolioSnapshot, type PublicPortfolioResponse } from "@/components/api/public";
import { getCategoryAndDescendantIds, getExpandedCategoryId } from "@/utils/categories";
import { orderArtworks } from "@/utils/artworks";
import { ArtworkSlider } from "./ArtworkSlider";
import { PaintingCategoryFilter } from "./PaintingCategoryFilter";

function PaintingsPageSkeleton() {
  return (
    <main className="paintings-experience" id="main-content" aria-busy="true">
      <div className="painting-filter-skeleton"><span /><span /><span /></div>
      <div className="paintings-page-skeleton">
        <span /><span /><span /><span />
      </div>
    </main>
  );
}

function PortfolioLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <main className="paintings-experience paintings-load-error" id="main-content">
      <p>We couldn’t load the gallery.</p>
      <button type="button" onClick={onRetry}>Try again</button>
    </main>
  );
}

export function PaintingsExperience() {
  const [data, setData] = useState<PublicPortfolioResponse | null>(() => getPublicPortfolioSnapshot());
  const [loadStatus, setLoadStatus] = useState<"loading" | "ready" | "error">(() => getPublicPortfolioSnapshot() ? "ready" : "loading");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [randomSeed, setRandomSeed] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    void getPublicPortfolio()
      .then((next) => {
        if (!active) return;
        setData(next);
        setLoadStatus("ready");
      })
      .catch((error: unknown) => {
        console.error("Unable to load paintings:", error);
        if (!active) return;
        const snapshot = getPublicPortfolioSnapshot();
        if (snapshot) {
          setData(snapshot);
          setLoadStatus("ready");
        } else {
          setLoadStatus("error");
        }
      });
    return () => { active = false; };
  }, [loadAttempt]);

  useEffect(() => {
    setRandomSeed(Math.floor(Math.random() * 2_147_483_646) + 1);
  }, []);

  const categories = useMemo(() => data?.paintingCategories ?? [], [data?.paintingCategories]);
  const expandedId = getExpandedCategoryId(categories, categoryId);
  const selectedIds = useMemo(
    () => categoryId ? new Set(getCategoryAndDescendantIds(categories, categoryId)) : null,
    [categories, categoryId],
  );

  const paintings = useMemo(
    () => orderArtworks(
      selectedIds
        ? (data?.artworks ?? []).filter((artwork) => artwork.paintingCategoryIds.some((id) => selectedIds.has(id)))
        : (data?.artworks ?? []),
      "random",
      randomSeed ?? 0,
    ),
    [data?.artworks, selectedIds, randomSeed],
  );

  if (!data) {
    if (loadStatus === "loading") return <PaintingsPageSkeleton />;
    return <PortfolioLoadError onRetry={() => { setLoadStatus("loading"); setLoadAttempt((attempt) => attempt + 1); }} />;
  }

  if (randomSeed === null) return <PaintingsPageSkeleton />;

  return (
    <main className="paintings-experience" data-series-expanded={expandedId === "series"} id="main-content">
      <PaintingCategoryFilter categories={categories} value={categoryId} onChange={setCategoryId} />
      <ArtworkSlider items={paintings} ariaLabel={categoryId ? "Paintings filtered by " + categoryId : "All paintings"} />
      <span className="sr-only" role="status">{paintings.length} paintings shown</span>
    </main>
  );
}
