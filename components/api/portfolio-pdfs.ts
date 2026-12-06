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
