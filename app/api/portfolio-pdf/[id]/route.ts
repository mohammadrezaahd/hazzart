import { streamPortfolioPdf } from "@/lib/portfolio-pdfs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  try {
    const response = await streamPortfolioPdf(id, request.headers.get("if-none-match"));
    if (!response) return new Response("Not found.", { status: 404 });

    const { pdf, result } = response;
    const headers = new Headers({
      "Content-Type": "application/pdf",
      "Content-Disposition": "inline; filename*=UTF-8''" + encodeURIComponent(pdf.name),
      "Cache-Control": "public, max-age=31536000, immutable",
      "ETag": result.blob.etag,
      "X-Content-Type-Options": "nosniff",
    });

    if (result.statusCode === 304) {
      return new Response(null, { status: 304, headers });
    }

    if (!result.stream) return new Response("Not found.", { status: 404 });
    if (typeof result.blob.size === "number") {
      headers.set("Content-Length", String(result.blob.size));
    }

    return new Response(result.stream, { headers });
  } catch {
    return new Response("Could not load PDF.", { status: 500 });
  }
}
