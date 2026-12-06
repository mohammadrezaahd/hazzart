import { requireAdminSession } from "@/lib/admin-auth";
import {
  getPortfolioPdfsAdminPayload,
  registerUploadedPortfolioPdf,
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

export async function POST(request: Request) {
  await requireAdminSession();

  try {
    const body = await request.json() as { id?: unknown; name?: unknown };
    if (typeof body.id !== "string" || typeof body.name !== "string") {
      throw new Error("Uploaded PDF details are required.");
    }

    const file = await registerUploadedPortfolioPdf({ id: body.id, name: body.name });
    return Response.json({
      file: { id: file.id, name: file.name, uploadedAt: file.uploadedAt },
    }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
