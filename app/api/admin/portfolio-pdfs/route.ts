import { requireAdminSession } from "@/lib/admin-auth";
import {
  getPortfolioPdfsAdminPayload,
  setActivePortfolioPdf,
} from "@/lib/portfolio-pdfs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function errorResponse(error: unknown, status = 400) {
  const message = error instanceof Error ? error.message : "Unexpected error.";
  return Response.json({ error: message }, { status });
}

export async function GET() {
  await requireAdminSession();

  try {
    return Response.json(await getPortfolioPdfsAdminPayload(), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return errorResponse(error, 500);
  }
}

export async function PUT(request: Request) {
  await requireAdminSession();

  try {
    const body = await request.json() as { id?: unknown };
    if (typeof body.id !== "string") {
      throw new Error("Choose a PDF before activating it.");
    }

    const activePdfId = await setActivePortfolioPdf(body.id);
    return Response.json({ activePdfId });
  } catch (error) {
    return errorResponse(error);
  }
}
