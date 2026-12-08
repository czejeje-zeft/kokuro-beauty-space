import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { seedDatabase } from "../../../prisma/seed";
import {
  getServiceDetailWithTherapists,
  getTherapistPublicProfile,
  listActiveCategories,
  listVerifiedTherapists,
  searchMarketplaceServices,
} from "../marketplace";

const prisma = new PrismaClient();

describe("Public Marketplace & Multi-Therapist Discovery", () => {
  beforeAll(async () => {
    await seedDatabase(prisma);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("lists all active multi-category beauty specialties with service and therapist counts", async () => {
    const categories = await listActiveCategories();
    expect(categories.length).toBeGreaterThanOrEqual(6);
    const slugs = new Set(categories.map((c) => c.slug));
    expect(slugs.has("nail-art")).toBe(true);
    expect(slugs.has("lash-brow")).toBe(true);
    expect(slugs.has("makeup-bridal")).toBe(true);
    expect(slugs.has("hair-styling")).toBe(true);
    expect(slugs.has("facial-skincare")).toBe(true);
    expect(slugs.has("spa-massage")).toBe(true);
  });

  it("excludes unverified (PENDING_REVIEW) therapists from public directory and profile endpoints", async () => {
    const directory = await listVerifiedTherapists();
    const slugs = directory.map((t) => t.slug);
    expect(slugs).toContain("ayumi-tan");
    expect(slugs).not.toContain("rina-setiawan");

    const unverifiedProfile = await getTherapistPublicProfile("rina-setiawan");
    expect(unverifiedProfile).toBeNull();
  });

  it("never exposes sensitive therapist bank or account PII in public profile payloads", async () => {
    const profile = await getTherapistPublicProfile("ayumi-tan");
    expect(profile).not.toBeNull();

    const serialized = JSON.stringify(profile);
    expect(serialized).not.toContain("bankAccountNumber");
    expect(serialized).not.toContain("5210984412");
    expect(serialized).not.toContain("passwordHash");
    expect(serialized).not.toContain("ayumi.therapist@kokuro.id");
  });

  it("returns multiple verified therapists offering the same service for customer comparison", async () => {
    const detail = await getServiceDetailWithTherapists("japanese-gel-nail-art");
    expect(detail).not.toBeNull();
    expect(detail!.offerings.length).toBeGreaterThanOrEqual(2);

    const therapistSlugs = detail!.offerings.map((o) => o.therapist.slug);
    expect(therapistSlugs).toContain("ayumi-tan");
    expect(therapistSlugs).toContain("clara-wijaya");
  });

  it("filters marketplace services accurately by category, area, and max budget", async () => {
    const kemangServices = await searchMarketplaceServices({
      category: "nail-art",
      area: "Kemang",
      maxPriceIdr: 300_000,
    });
    expect(kemangServices.length).toBeGreaterThanOrEqual(2);
    expect(kemangServices.every((s) => s.category.slug === "nail-art")).toBe(
      true
    );
    expect(kemangServices.every((s) => s.startingPriceIdr <= 300_000)).toBe(
      true
    );

    const impossibleArea = await searchMarketplaceServices({
      area: "NonExistentCityXYZ",
    });
    expect(impossibleArea).toHaveLength(0);
  });
});
