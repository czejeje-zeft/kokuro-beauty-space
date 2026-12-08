import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const [categories, verifiedTherapists] = await Promise.all([
      prisma.serviceCategory.count({ where: { isActive: true } }),
      prisma.therapistProfile.count({
        where: { verificationStatus: "VERIFIED" },
      }),
    ]);

    return NextResponse.json(
      {
        status: "ok",
        service: "kokuro-beauty-space",
        architecture: "nextjs-typescript-fullstack",
        model: "on-demand-home-service-marketplace",
        database: "connected",
        metrics: {
          activeCategories: categories,
          verifiedTherapists,
        },
        timestamp: new Date().toISOString(),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("[Healthcheck Error]", error);
    return NextResponse.json(
      {
        status: "degraded",
        service: "kokuro-beauty-space",
        database: "unavailable",
        timestamp: new Date().toISOString(),
      },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
}
