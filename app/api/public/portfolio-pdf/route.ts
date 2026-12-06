import { getCachedActivePortfolioPdf } from "@/lib/portfolio-pdfs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const pdf = await getCachedActivePortfolioPdf();
    const etag = '"portfolio-pdf-' + (pdf?.id ?? "none") + '"';
    const headers = {
      ETag: etag,
      "Cache-Control": "public, max-age=0, must-revalidate",
    };

    if (request.headers.get("if-none-match") === etag) {
      return new Response(null, { status: 304, headers });
    }

    return Response.json({
      pdf: pdf
        ? {
            id: pdf.id,
            name: pdf.name,
            uploadedAt: pdf.uploadedAt,
            url: "/api/portfolio-pdf/" + encodeURIComponent(pdf.id),
          }
        : null,
    }, { headers });
  } catch {
    return Response.json({ error: "Could not load the active portfolio PDF." }, { status: 500 });
  }
}
