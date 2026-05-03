import { NextRequest, NextResponse } from "next/server";
import { getRequiredEnv } from "@/lib/env";

export async function GET(request: NextRequest) {
  try {
    const rapidApiKey = getRequiredEnv("RAPIDAPI_KEY");
    const rapidApiHost = getRequiredEnv("RAPIDAPI_HOST");

    const path = request.nextUrl.searchParams.get("path") ?? "/upcoming";
    if (!path.startsWith("/")) {
      return NextResponse.json(
        { ok: false, error: "Query param `path` must start with /" },
        { status: 400 }
      );
    }

    const targetUrl = `https://${rapidApiHost}${path}`;
    const response = await fetch(targetUrl, {
      headers: {
        "X-RapidAPI-Key": rapidApiKey,
        "X-RapidAPI-Host": rapidApiHost,
      },
      next: { revalidate: 120 },
    });

    if (!response.ok) {
      const text = await response.text();
      return NextResponse.json(
        { ok: false, source: "rapid", status: response.status, error: text },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json({ ok: true, source: "rapid", targetUrl, data });
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        source: "rapid",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

