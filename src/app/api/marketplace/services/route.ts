import { NextRequest, NextResponse } from "next/server";
import {
  searchMarketplaceServices,
  type ServiceSearchFilters,
} from "@/lib/marketplace";
import { handleApiError } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const maxPriceRaw = sp.get("maxPrice");
    const minRatingRaw = sp.get("minRating");
    const sortRaw = sp.get("sort");

    const allowedSorts = ["featured", "price_asc", "price_desc", "rating"];
    const sort =
      sortRaw && allowedSorts.includes(sortRaw)
        ? (sortRaw as ServiceSearchFilters["sort"])
        : "featured";

    const services = await searchMarketplaceServices({
      q: sp.get("q") ?? undefined,
      category: sp.get("category") ?? undefined,
      area: sp.get("area") ?? undefined,
      maxPriceIdr: maxPriceRaw ? Number.parseInt(maxPriceRaw, 10) : undefined,
      minRating: minRatingRaw ? Number.parseFloat(minRatingRaw) : undefined,
      sort,
    });

    return NextResponse.json({ services, count: services.length }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
