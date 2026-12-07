import { NextRequest, NextResponse } from "next/server";
import { listVerifiedTherapists } from "@/lib/marketplace";
import { handleApiError } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const minRatingRaw = sp.get("minRating");

    const therapists = await listVerifiedTherapists({
      q: sp.get("q") ?? undefined,
      category: sp.get("category") ?? undefined,
      area: sp.get("area") ?? undefined,
      minRating: minRatingRaw ? Number.parseFloat(minRatingRaw) : undefined,
    });

    return NextResponse.json(
      { therapists, count: therapists.length },
      { status: 200 }
    );
  } catch (error) {
    return handleApiError(error);
  }
}
