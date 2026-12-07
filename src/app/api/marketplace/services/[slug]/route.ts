import { NextResponse } from "next/server";
import { getServiceDetailWithTherapists } from "@/lib/marketplace";
import { handleApiError } from "@/lib/auth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const service = await getServiceDetailWithTherapists(slug);

    if (!service) {
      return NextResponse.json({ error: "Service not found" }, { status: 404 });
    }

    return NextResponse.json({ service }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
