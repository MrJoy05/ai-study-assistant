import { NextResponse } from "next/server";
import { isServerNhostConfigured } from "@/lib/nhost-db";
import { listDocuments } from "@/lib/vector-store";

export const runtime = "nodejs";

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const localDocuments = await listDocuments();

  return NextResponse.json({
    environment: process.env.NODE_ENV,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    nhostConfigured: isServerNhostConfigured(),
    paypalConfigured: Boolean(process.env.NEXT_PUBLIC_PAYPAL_CLIENT_ID),
    localDocumentCount: localDocuments.length,
    routes: ["/", "/privacy", "/ai-model", "/api/documents", "/api/study"]
  });
}
