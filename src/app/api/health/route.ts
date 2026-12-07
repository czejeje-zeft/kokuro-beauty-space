import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json(
    {
      status: "ok",
      service: "kokuro-beauty-space",
      architecture: "nextjs-typescript-fullstack",
      model: "on-demand-home-service-marketplace",
      timestamp: new Date().toISOString(),
    },
    { status: 200 }
  );
}
