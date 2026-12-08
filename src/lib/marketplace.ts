import { Prisma, TherapistVerificationStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface ServiceSearchFilters {
  q?: string;
  category?: string;
  area?: string;
  maxPriceIdr?: number;
  minRating?: number;
  sort?: "featured" | "price_asc" | "price_desc" | "rating";
}

export interface TherapistSearchFilters {
  q?: string;
  category?: string;
  area?: string;
  minRating?: number;
}

const PUBLIC_THERAPIST_SELECT = {
  id: true,
  slug: true,
  displayName: true,
  headline: true,
  bio: true,
  yearsExperience: true,
  city: true,
  serviceAreas: true,
  coverageRadiusKm: true,
  verificationStatus: true,
  verifiedAt: true,
  ratingAvg: true,
  reviewCount: true,
  completedBookingsCount: true,
  isAcceptingBookings: true,
  user: {
    select: {
      avatarUrl: true,
    },
  },
} satisfies Prisma.TherapistProfileSelect;

export async function listActiveCategories() {
  const categories = await prisma.serviceCategory.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      services: {
        where: { isActive: true },
        select: {
          id: true,
          therapistServices: {
            where: {
              isActive: true,
              therapist: {
                verificationStatus: TherapistVerificationStatus.VERIFIED,
                isAcceptingBookings: true,
              },
            },
            select: { therapistId: true },
          },
        },
      },
    },
  });

  return categories.map((cat) => {
    const therapistIds = new Set<string>();
    for (const svc of cat.services) {
      for (const ts of svc.therapistServices) {
        therapistIds.add(ts.therapistId);
      }
    }

    return {
      id: cat.id,
      slug: cat.slug,
      name: cat.name,
      description: cat.description,
      iconName: cat.iconName,
      imageUrl: cat.imageUrl,
      serviceCount: cat.services.length,
      therapistCount: therapistIds.size,
    };
  });
}

export async function searchMarketplaceServices(
  filters: ServiceSearchFilters = {}
) {
  const query = filters.q?.trim().toLowerCase();
  const area = filters.area?.trim().toLowerCase();
  const minRating =
    typeof filters.minRating === "number" && !Number.isNaN(filters.minRating)
      ? filters.minRating
      : undefined;
  const maxPriceIdr =
    typeof filters.maxPriceIdr === "number" &&
    !Number.isNaN(filters.maxPriceIdr) &&
    filters.maxPriceIdr > 0
      ? filters.maxPriceIdr
      : undefined;

  const services = await prisma.service.findMany({
    where: {
      isActive: true,
      category: {
        isActive: true,
        ...(filters.category ? { slug: filters.category } : {}),
      },
    },
    include: {
      category: {
        select: { id: true, slug: true, name: true },
      },
      therapistServices: {
        where: {
          isActive: true,
          therapist: {
            verificationStatus: TherapistVerificationStatus.VERIFIED,
            isAcceptingBookings: true,
          },
        },
        include: {
          therapist: {
            select: PUBLIC_THERAPIST_SELECT,
          },
        },
        orderBy: [{ priceIdr: "asc" }],
      },
    },
    orderBy: [{ isFeatured: "desc" }, { name: "asc" }],
  });

  const mapped = services
    .map((service) => {
      // Filter matching therapist offerings by area, price, and rating
      const matchingOffers = service.therapistServices.filter((ts) => {
        if (maxPriceIdr && ts.priceIdr > maxPriceIdr) return false;
        if (minRating && ts.therapist.ratingAvg < minRating) return false;
        if (area) {
          const areaHaystack =
            `${ts.therapist.city} ${ts.therapist.serviceAreas}`.toLowerCase();
          if (!areaHaystack.includes(area)) return false;
        }
        return true;
      });

      const startingPriceIdr =
        matchingOffers.length > 0
          ? Math.min(...matchingOffers.map((o) => o.priceIdr))
          : service.suggestedPriceIdr;

      const topRating =
        matchingOffers.length > 0
          ? Math.max(...matchingOffers.map((o) => o.therapist.ratingAvg))
          : 0;

      return {
        id: service.id,
        slug: service.slug,
        name: service.name,
        shortDescription: service.shortDescription,
        durationMinutes: service.durationMinutes,
        suggestedPriceIdr: service.suggestedPriceIdr,
        startingPriceIdr,
        imageUrl: service.imageUrl,
        isFeatured: service.isFeatured,
        category: service.category,
        availableTherapistsCount: matchingOffers.length,
        topRating,
        therapistsPreview: matchingOffers.slice(0, 3).map((offer) => ({
          therapistServiceId: offer.id,
          therapistId: offer.therapist.id,
          slug: offer.therapist.slug,
          displayName: offer.therapist.displayName,
          priceIdr: offer.priceIdr,
          ratingAvg: offer.therapist.ratingAvg,
          city: offer.therapist.city,
        })),
      };
    })
    .filter((item) => {
      if (query) {
        const haystack =
          `${item.name} ${item.shortDescription} ${item.category.name}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      if (area || minRating || maxPriceIdr) {
        return item.availableTherapistsCount > 0;
      }
      return true;
    });

  switch (filters.sort) {
    case "price_asc":
      mapped.sort((a, b) => a.startingPriceIdr - b.startingPriceIdr);
      break;
    case "price_desc":
      mapped.sort((a, b) => b.startingPriceIdr - a.startingPriceIdr);
      break;
    case "rating":
      mapped.sort((a, b) => b.topRating - a.topRating);
      break;
    case "featured":
    default:
      mapped.sort((a, b) => {
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        return b.availableTherapistsCount - a.availableTherapistsCount;
      });
      break;
  }

  return mapped;
}

export async function getServiceDetailWithTherapists(slug: string) {
  const service = await prisma.service.findFirst({
    where: {
      slug,
      isActive: true,
      category: { isActive: true },
    },
    include: {
      category: {
        select: { id: true, slug: true, name: true, description: true },
      },
      therapistServices: {
        where: {
          isActive: true,
          therapist: {
            verificationStatus: TherapistVerificationStatus.VERIFIED,
            isAcceptingBookings: true,
          },
        },
        include: {
          therapist: {
            select: PUBLIC_THERAPIST_SELECT,
          },
        },
        orderBy: [
          { therapist: { ratingAvg: "desc" } },
          { therapist: { completedBookingsCount: "desc" } },
        ],
      },
    },
  });

  if (!service) {
    return null;
  }

  return {
    id: service.id,
    slug: service.slug,
    name: service.name,
    shortDescription: service.shortDescription,
    description: service.description,
    durationMinutes: service.durationMinutes,
    suggestedPriceIdr: service.suggestedPriceIdr,
    minPriceIdr: service.minPriceIdr,
    maxPriceIdr: service.maxPriceIdr,
    imageUrl: service.imageUrl,
    isFeatured: service.isFeatured,
    category: service.category,
    offerings: service.therapistServices.map((ts) => ({
      therapistServiceId: ts.id,
      priceIdr: ts.priceIdr,
      durationMinutes: ts.durationMinutes,
      notes: ts.notes,
      therapist: {
        id: ts.therapist.id,
        slug: ts.therapist.slug,
        displayName: ts.therapist.displayName,
        headline: ts.therapist.headline,
        yearsExperience: ts.therapist.yearsExperience,
        city: ts.therapist.city,
        serviceAreas: ts.therapist.serviceAreas
          .split(",")
          .map((a) => a.trim())
          .filter(Boolean),
        coverageRadiusKm: ts.therapist.coverageRadiusKm,
        ratingAvg: ts.therapist.ratingAvg,
        reviewCount: ts.therapist.reviewCount,
        completedBookingsCount: ts.therapist.completedBookingsCount,
        avatarUrl: ts.therapist.user.avatarUrl,
      },
    })),
  };
}

export async function listVerifiedTherapists(
  filters: TherapistSearchFilters = {}
) {
  const query = filters.q?.trim().toLowerCase();
  const area = filters.area?.trim().toLowerCase();
  const minRating =
    typeof filters.minRating === "number" && !Number.isNaN(filters.minRating)
      ? filters.minRating
      : undefined;

  const therapists = await prisma.therapistProfile.findMany({
    where: {
      verificationStatus: TherapistVerificationStatus.VERIFIED,
      isAcceptingBookings: true,
      ...(minRating ? { ratingAvg: { gte: minRating } } : {}),
    },
    select: {
      ...PUBLIC_THERAPIST_SELECT,
      therapistServices: {
        where: { isActive: true, service: { isActive: true } },
        select: {
          id: true,
          priceIdr: true,
          service: {
            select: {
              id: true,
              slug: true,
              name: true,
              category: {
                select: { slug: true, name: true },
              },
            },
          },
        },
      },
      portfolioItems: {
        orderBy: { sortOrder: "asc" },
        take: 1,
        select: { imageUrl: true },
      },
    },
    orderBy: [{ ratingAvg: "desc" }, { completedBookingsCount: "desc" }],
  });

  return therapists
    .filter((t) => {
      if (filters.category) {
        const hasCat = t.therapistServices.some(
          (ts) => ts.service.category.slug === filters.category
        );
        if (!hasCat) return false;
      }
      if (area) {
        const areaHaystack = `${t.city} ${t.serviceAreas}`.toLowerCase();
        if (!areaHaystack.includes(area)) return false;
      }
      if (query) {
        const servicesText = t.therapistServices
          .map((ts) => `${ts.service.name} ${ts.service.category.name}`)
          .join(" ");
        const haystack =
          `${t.displayName} ${t.headline} ${t.bio} ${t.city} ${t.serviceAreas} ${servicesText}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    })
    .map((t) => {
      const categoryNames = Array.from(
        new Set(t.therapistServices.map((ts) => ts.service.category.name))
      );
      const startingPriceIdr =
        t.therapistServices.length > 0
          ? Math.min(...t.therapistServices.map((ts) => ts.priceIdr))
          : null;

      return {
        id: t.id,
        slug: t.slug,
        displayName: t.displayName,
        headline: t.headline,
        yearsExperience: t.yearsExperience,
        city: t.city,
        serviceAreas: t.serviceAreas
          .split(",")
          .map((a) => a.trim())
          .filter(Boolean),
        coverageRadiusKm: t.coverageRadiusKm,
        ratingAvg: t.ratingAvg,
        reviewCount: t.reviewCount,
        completedBookingsCount: t.completedBookingsCount,
        avatarUrl: t.user.avatarUrl,
        coverImageUrl: t.portfolioItems[0]?.imageUrl ?? "/images/nail-hero.png",
        categories: categoryNames,
        serviceCount: t.therapistServices.length,
        startingPriceIdr,
      };
    });
}

export async function getTherapistPublicProfile(slug: string) {
  const therapist = await prisma.therapistProfile.findFirst({
    where: {
      slug,
      verificationStatus: TherapistVerificationStatus.VERIFIED,
    },
    select: {
      ...PUBLIC_THERAPIST_SELECT,
      availabilities: {
        where: { isActive: true },
        orderBy: { dayOfWeek: "asc" },
        select: {
          dayOfWeek: true,
          startTime: true,
          endTime: true,
        },
      },
      portfolioItems: {
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          title: true,
          caption: true,
          imageUrl: true,
          categorySlug: true,
        },
      },
      therapistServices: {
        where: { isActive: true, service: { isActive: true } },
        orderBy: { priceIdr: "asc" },
        select: {
          id: true,
          priceIdr: true,
          durationMinutes: true,
          notes: true,
          service: {
            select: {
              id: true,
              slug: true,
              name: true,
              shortDescription: true,
              imageUrl: true,
              category: {
                select: { slug: true, name: true },
              },
            },
          },
        },
      },
      reviews: {
        where: { isPublished: true },
        orderBy: { createdAt: "desc" },
        take: 10,
        select: {
          id: true,
          rating: true,
          comment: true,
          createdAt: true,
          customer: {
            select: { fullName: true },
          },
        },
      },
    },
  });

  if (!therapist) {
    return null;
  }

  return {
    id: therapist.id,
    slug: therapist.slug,
    displayName: therapist.displayName,
    headline: therapist.headline,
    bio: therapist.bio,
    yearsExperience: therapist.yearsExperience,
    city: therapist.city,
    serviceAreas: therapist.serviceAreas
      .split(",")
      .map((a) => a.trim())
      .filter(Boolean),
    coverageRadiusKm: therapist.coverageRadiusKm,
    verifiedAt: therapist.verifiedAt,
    ratingAvg: therapist.ratingAvg,
    reviewCount: therapist.reviewCount,
    completedBookingsCount: therapist.completedBookingsCount,
    isAcceptingBookings: therapist.isAcceptingBookings,
    avatarUrl: therapist.user.avatarUrl,
    availabilities: therapist.availabilities,
    portfolioItems: therapist.portfolioItems,
    services: therapist.therapistServices.map((ts) => ({
      therapistServiceId: ts.id,
      priceIdr: ts.priceIdr,
      durationMinutes: ts.durationMinutes,
      notes: ts.notes,
      serviceId: ts.service.id,
      serviceSlug: ts.service.slug,
      serviceName: ts.service.name,
      shortDescription: ts.service.shortDescription,
      imageUrl: ts.service.imageUrl,
      category: ts.service.category,
    })),
    reviews: therapist.reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.createdAt,
      customerName: r.customer.fullName,
    })),
  };
}

export async function listPublishedArticles(limit: number = 3) {
  return prisma.article.findMany({
    where: { isPublished: true },
    orderBy: { publishedAt: "desc" },
    take: limit,
    select: {
      id: true,
      slug: true,
      title: true,
      excerpt: true,
      coverImageUrl: true,
      categoryTag: true,
      publishedAt: true,
    },
  });
}

export async function getMarketplaceStats() {
  const [verifiedTherapists, activeCategories, activeServices] =
    await Promise.all([
      prisma.therapistProfile.count({
        where: {
          verificationStatus: TherapistVerificationStatus.VERIFIED,
          isAcceptingBookings: true,
        },
      }),
      prisma.serviceCategory.count({ where: { isActive: true } }),
      prisma.service.count({ where: { isActive: true } }),
    ]);

  return {
    verifiedTherapists,
    activeCategories,
    activeServices,
  };
}
