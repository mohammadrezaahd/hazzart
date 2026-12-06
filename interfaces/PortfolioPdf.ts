export interface PortfolioPdf {
  id: string;
  name: string;
  uploadedAt: string;
}

export interface PortfolioPdfAdminPayload {
  files: PortfolioPdf[];
  activePdfId: string | null;
}
