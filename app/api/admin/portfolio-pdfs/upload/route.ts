import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/admin-auth";
import {
  MAX_PORTFOLIO_PDF_SIZE,
  normalizePortfolioPdfName,
  saveUploadedPortfolioPdf,
} from "@/lib/portfolio-pdfs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function parsePayload(value: string | null | undefined) {
  if (!value) throw new Error("Missing upload metadata.");

  const payload = JSON.parse(value) as { id?: unknown; name?: unknown };
  if (typeof payload.id !== "string" || typeof payload.name !== "string") {
    throw new Error("Invalid upload metadata.");
  }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(payload.id)) {
    throw new Error("Invalid PDF identifier.");
  }

  return {
    id: payload.id,
    name: normalizePortfolioPdfName(payload.name),
  };
}

export async function POST(request: Request) {
  let body: HandleUploadBody;

  try {
    body = await request.json() as HandleUploadBody;
  } catch {
    return NextResponse.json({ error: "Invalid upload request." }, { status: 400 });
  }

  try {
    const response = await handleUpload({
      request,
      body,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        await requireAdminSession();

        const payload = parsePayload(clientPayload);
        if (pathname !== "portfolio-pdfs/" + payload.id + ".pdf") {
          throw new Error("Invalid PDF destination.");
        }

        return {
          allowedContentTypes: ["application/pdf"],
          maximumSizeInBytes: MAX_PORTFOLIO_PDF_SIZE,
          addRandomSuffix: false,
          tokenPayload: JSON.stringify(payload),
        };
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const payload = parsePayload(tokenPayload);
        await saveUploadedPortfolioPdf({
          id: payload.id,
          name: payload.name,
          pathname: blob.pathname,
          contentType: blob.contentType,
        });
      },
    });

    return NextResponse.json(response);
  } catch (error) {
    const message = error instanceof Error ? error.message : "PDF upload failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
