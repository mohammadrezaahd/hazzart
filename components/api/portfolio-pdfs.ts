import type { PortfolioPdfAdminPayload } from "@/interfaces/PortfolioPdf";
import { apiClient } from "./client";

export async function getAdminPortfolioPdfs() {
  const response = await apiClient.get<PortfolioPdfAdminPayload>(
    "/api/admin/portfolio-pdfs",
    { params: { _: Date.now() } },
  );
  return response.data;
}

export async function setActiveAdminPortfolioPdf(id: string) {
  const response = await apiClient.put<{ activePdfId: string }>(
    "/api/admin/portfolio-pdfs",
    { id },
  );
  return response.data.activePdfId;
}

export async function createAdminPortfolioPdfUploadUrl(id: string, name: string) {
  const response = await apiClient.post<{ presignedUrl: string; validUntil: number }>(
    "/api/admin/portfolio-pdfs/upload",
    { id, name },
  );
  return response.data;
}

export async function registerAdminPortfolioPdf(id: string, name: string) {
  const response = await apiClient.post<{ file: { id: string; name: string; uploadedAt: string } }>(
    "/api/admin/portfolio-pdfs",
    { id, name },
  );
  return response.data.file;
}
