import type { PortfolioData } from "@/interfaces/Portfolio";
import { apiClient } from "./client";

export interface PublicPortfolioResponse extends PortfolioData {
  contact: string;
  cv: string;
  socials: Array<{
    id: string;
    name: string;
    url: string;
    iconSvg: string;
  }>;
}

const CACHE_TTL = 60_000;

let cache: PublicPortfolioResponse | null = null;
let cacheUpdatedAt = 0;
let inFlight: Promise<PublicPortfolioResponse> | null = null;

export function getPublicPortfolioSnapshot() {
  return cache;
}

async function refreshPublicPortfolio() {
  if (inFlight) return inFlight;

  inFlight = apiClient
    .get<PublicPortfolioResponse>("/api/public/portfolio", { timeout: 12_000 })
    .then((response) => {
      cache = response.data;
      cacheUpdatedAt = Date.now();
      return response.data;
    })
    .finally(() => {
      inFlight = null;
    });

  return inFlight;
}

export async function getPublicPortfolio(options?: { forceRefresh?: boolean }) {
  if (!options?.forceRefresh && cache && Date.now() - cacheUpdatedAt < CACHE_TTL) {
    return cache;
  }

  return refreshPublicPortfolio();
}
