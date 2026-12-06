import { issueSignedToken, presignUrl } from "@vercel/blob";
import { requireAdminSession } from "@/lib/admin-auth";
import {
  MAX_PORTFOLIO_PDF_SIZE,
  normalizePortfolioPdfName,
} from "@/lib/portfolio-pdfs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PDF_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const UPLOAD_URL_TTL_MS = 15 * 60 * 1000;

export async function POST(request: Request) {
  await requireAdminSession();

  try {
    const body = await request.json() as { id?: unknown; name?: unknown };
    if (typeof body.id !== "string" || !PDF_ID_PATTERN.test(body.id)) {
      throw new Error("Invalid PDF identifier.");
    }
    if (typeof body.name !== "string") {
      throw new Error("PDF filename is required.");
    }

    const id = body.id;
    const name = normalizePortfolioPdfName(body.name);
    const pathname = "portfolio-pdfs/" + id + ".pdf";
    const validUntil = Date.now() + UPLOAD_URL_TTL_MS;

    // Signed URLs use the project's Vercel OIDC credentials when available.
    // This avoids requiring a long-lived BLOB_READ_WRITE_TOKEN just to mint
    // client-upload tokens through @vercel/blob/client's handleUpload helper.
    const signedToken = await issueSignedToken({
      pathname,
      operations: ["put"],
      validUntil,
      allowedContentTypes: ["application/pdf"],
      maximumSizeInBytes: MAX_PORTFOLIO_PDF_SIZE,
    });

    const { presignedUrl } = await presignUrl(signedToken, {
      pathname,
      operation: "put",
      access: "private",
      validUntil,
    });

    return Response.json(
      { presignedUrl, id, name, validUntil },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not prepare PDF upload.";
    return Response.json({ error: message }, { status: 400 });
  }
}
