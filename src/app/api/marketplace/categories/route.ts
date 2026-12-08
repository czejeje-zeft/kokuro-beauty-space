import { NextResponse } from "next/server";
import { listActiveCategories } from "@/lib/marketplace";
import { handleApiError } from "@/lib/auth";

export async function GET() {
  try {
    const categories = await listActiveCategories();
    return NextResponse.json({ categories }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}
