import { get, head } from "@vercel/blob";
import { revalidateTag, unstable_cache } from "next/cache";
import { getDatabase } from "@/lib/mongodb";

const PDF_COLLECTION = "portfolio_pdfs";
const SETTINGS_COLLECTION = "portfolio_pdf_settings";
const ACTIVE_SETTINGS_ID = "active";
const ACTIVE_PDF_CACHE_TAG = "active-portfolio-pdf";

export const MAX_PORTFOLIO_PDF_SIZE = 50 * 1024 * 1024;

export interface PortfolioPdfRecord {
  id: string;
  name: string;
  pathname: string;
  contentType: "application/pdf";
  uploadedAt: string;
}

interface PortfolioPdfDocument extends PortfolioPdfRecord {
  _id: string;
}

interface PortfolioPdfSettingsDocument {
  _id: string;
  activePdfId: string;
  updatedAt: string;
}

function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function normalizePortfolioPdfName(value: string) {
  const name = value.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (!name || name.length > 180 || !name.toLowerCase().endsWith(".pdf")) {
    throw new Error("A valid PDF filename is required (maximum 180 characters).");
  }
  return name;
}

export async function saveUploadedPortfolioPdf(input: {
  id: string;
  name: string;
  pathname: string;
  contentType: string;
}) {
  if (!isUuid(input.id)) throw new Error("Invalid PDF identifier.");
  if (input.pathname !== "portfolio-pdfs/" + input.id + ".pdf") {
    throw new Error("Invalid PDF storage path.");
  }
  if (input.contentType !== "application/pdf") {
    throw new Error("Only PDF documents are accepted.");
  }

  const document: PortfolioPdfDocument = {
    _id: input.id,
    id: input.id,
    name: normalizePortfolioPdfName(input.name),
    pathname: input.pathname,
    contentType: "application/pdf",
    uploadedAt: new Date().toISOString(),
  };

  const db = await getDatabase();
  await db.collection<PortfolioPdfDocument>(PDF_COLLECTION).updateOne(
    { _id: input.id },
    { $setOnInsert: document },
    { upsert: true },
  );

  return document;
}

export async function registerUploadedPortfolioPdf(input: { id: string; name: string }) {
  if (!isUuid(input.id)) throw new Error("Invalid PDF identifier.");

  const pathname = "portfolio-pdfs/" + input.id + ".pdf";
  const metadata = await head(pathname);

  if (metadata.contentType !== "application/pdf") {
    throw new Error("The uploaded file is not a PDF document.");
  }
  if (metadata.size <= 0 || metadata.size > MAX_PORTFOLIO_PDF_SIZE) {
    throw new Error("PDF files must be 50 MB or smaller.");
  }

  return saveUploadedPortfolioPdf({
    id: input.id,
    name: input.name,
    pathname,
    contentType: metadata.contentType,
  });
}

export async function getPortfolioPdfsAdminPayload() {
  const db = await getDatabase();
  const [documents, settings] = await Promise.all([
    db.collection<PortfolioPdfDocument>(PDF_COLLECTION)
      .find({})
      .sort({ uploadedAt: -1 })
      .toArray(),
    db.collection<PortfolioPdfSettingsDocument>(SETTINGS_COLLECTION)
      .findOne({ _id: ACTIVE_SETTINGS_ID }),
  ]);

  return {
    files: documents.map(({ _id: _ignored, id, name, uploadedAt }) => ({
      id,
      name,
      uploadedAt,
    })),
    activePdfId: settings?.activePdfId ?? null,
  };
}

export async function getPortfolioPdfById(id: string) {
  if (!isUuid(id)) return null;

  const db = await getDatabase();
  const document = await db.collection<PortfolioPdfDocument>(PDF_COLLECTION)
    .findOne({ _id: id });

  if (!document) return null;

  const { _id: _ignored, ...record } = document;
  return record;
}

export async function getActivePortfolioPdf() {
  const db = await getDatabase();
  const settings = await db.collection<PortfolioPdfSettingsDocument>(SETTINGS_COLLECTION)
    .findOne({ _id: ACTIVE_SETTINGS_ID });

  if (!settings?.activePdfId) return null;
  return getPortfolioPdfById(settings.activePdfId);
}

export const getCachedActivePortfolioPdf = unstable_cache(
  async () => getActivePortfolioPdf(),
  [ACTIVE_PDF_CACHE_TAG],
  {
    revalidate: 300,
    tags: [ACTIVE_PDF_CACHE_TAG],
  },
);

export async function setActivePortfolioPdf(id: string) {
  const pdf = await getPortfolioPdfById(id);
  if (!pdf) throw new Error("The selected PDF was not found.");

  const db = await getDatabase();
  await db.collection<PortfolioPdfSettingsDocument>(SETTINGS_COLLECTION).updateOne(
    { _id: ACTIVE_SETTINGS_ID },
    {
      $set: { activePdfId: id, updatedAt: new Date().toISOString() },
      $setOnInsert: { _id: ACTIVE_SETTINGS_ID },
    },
    { upsert: true },
  );

  revalidateTag(ACTIVE_PDF_CACHE_TAG);
  return id;
}

export async function streamPortfolioPdf(id: string, ifNoneMatch?: string | null) {
  const pdf = await getCachedActivePortfolioPdf();
  if (!pdf || pdf.id !== id) return null;

  const result = await get(pdf.pathname, {
    access: "private",
    ...(ifNoneMatch ? { ifNoneMatch } : {}),
  });

  if (!result) return null;
  return { pdf, result };
}
