import { NextResponse } from "next/server";
import { getTherapistPublicProfile } from "@/lib/marketplace";
import { handleApiError } from "@/lib/auth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const therapist = await getTherapistPublicProfile(slug);

    if (!therapist) {
      return NextResponse.json(
        { error: "Therapist not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ therapist }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
