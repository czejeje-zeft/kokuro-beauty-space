import bcrypt from "bcryptjs";
import {
  BookingStatus,
  ConsultationStatus,
  KycDocumentStatus,
  KycDocumentType,
  LedgerDirection,
  LedgerEntryType,
  PaymentMethod,
  PaymentStatus,
  PayoutStatus,
  PrismaClient,
  SafetyIncidentStatus,
  SafetySeverity,
  ServiceProposalStatus,
  TherapistVerificationStatus,
  UserRole,
} from "@prisma/client";
import { calculateCommission } from "../src/lib/domain";

const prisma = new PrismaClient();

export const DEMO_PASSWORD = "KokuroDemo!2026";

export async function seedDatabase(client: PrismaClient = prisma) {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // 1. Platform Settings
  const settings = [
    { key: "default_commission_bps", value: "1500" },
    { key: "booking_lead_hours", value: "2" },
    { key: "platform_currency", value: "IDR" },
    { key: "support_whatsapp", value: "+6281234567890" },
    { key: "platform_name", value: "Kokuro Beauty Space" },
  ];

  for (const setting of settings) {
    await client.platformSetting.upsert({
      where: { key: setting.key },
      update: { value: setting.value },
      create: setting,
    });
  }

  // 2. Structured RBAC Users (all 5 roles)
  const superAdmin = await client.user.upsert({
    where: { email: "superadmin@kokuro.id" },
    update: { fullName: "Nadia Prameswari", role: UserRole.SUPER_ADMIN },
    create: {
      email: "superadmin@kokuro.id",
      phone: "+628111000001",
      passwordHash,
      fullName: "Nadia Prameswari",
      role: UserRole.SUPER_ADMIN,
      emailVerifiedAt: new Date("2026-01-05T08:00:00Z"),
    },
  });

  const opsAdmin = await client.user.upsert({
    where: { email: "ops@kokuro.id" },
    update: { fullName: "Raka Mahendra", role: UserRole.OPS_ADMIN },
    create: {
      email: "ops@kokuro.id",
      phone: "+628111000002",
      passwordHash,
      fullName: "Raka Mahendra",
      role: UserRole.OPS_ADMIN,
      emailVerifiedAt: new Date("2026-01-06T08:00:00Z"),
    },
  });

  const financeAdmin = await client.user.upsert({
    where: { email: "finance@kokuro.id" },
    update: { fullName: "Sinta Wulandari", role: UserRole.FINANCE_ADMIN },
    create: {
      email: "finance@kokuro.id",
      phone: "+628111000003",
      passwordHash,
      fullName: "Sinta Wulandari",
      role: UserRole.FINANCE_ADMIN,
      emailVerifiedAt: new Date("2026-01-06T08:00:00Z"),
    },
  });

  const customerAlya = await client.user.upsert({
    where: { email: "customer@kokuro.id" },
    update: { fullName: "Alya Putri", role: UserRole.CUSTOMER },
    create: {
      email: "customer@kokuro.id",
      phone: "+628122000001",
      passwordHash,
      fullName: "Alya Putri",
      role: UserRole.CUSTOMER,
      emailVerifiedAt: new Date("2026-02-01T09:00:00Z"),
    },
  });

  const customerMika = await client.user.upsert({
    where: { email: "mika.customer@kokuro.id" },
    update: { fullName: "Mika Santoso", role: UserRole.CUSTOMER },
    create: {
      email: "mika.customer@kokuro.id",
      phone: "+628122000002",
      passwordHash,
      fullName: "Mika Santoso",
      role: UserRole.CUSTOMER,
      emailVerifiedAt: new Date("2026-02-10T09:00:00Z"),
    },
  });

  // 3. Therapists (4 VERIFIED + 1 PENDING_REVIEW)
  const therapistSpecs = [
    {
      email: "ayumi.therapist@kokuro.id",
      phone: "+628133000001",
      fullName: "Ayumi Tan",
      slug: "ayumi-tan",
      displayName: "Ayumi Tan",
      headline: "Japanese Gel Nail Artist & Soft-Wispy Lash Specialist",
      bio: "6+ years specializing in bespoke Japanese gel nail art, Russian manicure hygiene, and lightweight wispy lash extensions brought cleanly to your living room.",
      yearsExperience: 6,
      city: "Jakarta Selatan",
      serviceAreas: "Kemang, Senopati, Kebayoran Baru, Pondok Indah, Menteng",
      baseLatitude: -6.2607,
      baseLongitude: 106.8132,
      coverageRadiusKm: 18,
      verificationStatus: TherapistVerificationStatus.VERIFIED,
      ratingAvg: 4.95,
      reviewCount: 42,
      completedBookingsCount: 118,
      bankName: "BCA",
      bankAccountNumber: "5210984412",
      bankAccountHolder: "Ayumi Tan",
    },
    {
      email: "clara.therapist@kokuro.id",
      phone: "+628133000002",
      fullName: "Clara Wijaya",
      slug: "clara-wijaya",
      displayName: "Clara Wijaya",
      headline: "Editorial Makeup Artist & Contemporary Nail Designer",
      bio: "Certified bridal and soft-glam makeup artist with a background in luxury minimalist nail art. Fully portable pro lighting & sanitized kit for home visits.",
      yearsExperience: 5,
      city: "Jakarta Selatan",
      serviceAreas: "Kuningan, SCBD, Kemang, Puri Indah, Senayan",
      baseLatitude: -6.2241,
      baseLongitude: 106.8266,
      coverageRadiusKm: 20,
      verificationStatus: TherapistVerificationStatus.VERIFIED,
      ratingAvg: 4.88,
      reviewCount: 29,
      completedBookingsCount: 84,
      bankName: "Mandiri",
      bankAccountNumber: "124009873311",
      bankAccountHolder: "Clara Wijaya",
    },
    {
      email: "hana.therapist@kokuro.id",
      phone: "+628133000003",
      fullName: "Hana Kusuma",
      slug: "hana-kusuma",
      displayName: "Hana Kusuma",
      headline: "Holistic Facialist, Brow Architect & Lash Technician",
      bio: "Licensed esthetician delivering barrier-safe glow facials, keratin lash lifts, and tailored brow lamination across central & west Jakarta homes.",
      yearsExperience: 7,
      city: "Jakarta Pusat",
      serviceAreas: "Menteng, Thamrin, Pluit, PIK, BSD City",
      baseLatitude: -6.1944,
      baseLongitude: 106.8229,
      coverageRadiusKm: 22,
      verificationStatus: TherapistVerificationStatus.VERIFIED,
      ratingAvg: 4.92,
      reviewCount: 36,
      completedBookingsCount: 97,
      bankName: "BCA",
      bankAccountNumber: "6041122398",
      bankAccountHolder: "Hana Kusuma",
    },
    {
      email: "devi.therapist@kokuro.id",
      phone: "+628133000004",
      fullName: "Devi Anggraini",
      slug: "devi-anggraini",
      displayName: "Devi Anggraini",
      headline: "Senior Hair Stylist & Aromatherapy Home-Spa Therapist",
      bio: "8 years of experience combining salon blowouts, event updos, and restorative Balinese aromatherapy massage with hospital-grade linens delivered to your home.",
      yearsExperience: 8,
      city: "Jakarta Selatan",
      serviceAreas: "Cilandak, Bintaro, Kemang, Cinere, Depok",
      baseLatitude: -6.2889,
      baseLongitude: 106.7975,
      coverageRadiusKm: 20,
      verificationStatus: TherapistVerificationStatus.VERIFIED,
      ratingAvg: 4.9,
      reviewCount: 51,
      completedBookingsCount: 145,
      bankName: "BNI",
      bankAccountNumber: "0882341190",
      bankAccountHolder: "Devi Anggraini",
    },
    {
      email: "rina.therapist@kokuro.id",
      phone: "+628133000005",
      fullName: "Rina Setiawan",
      slug: "rina-setiawan",
      displayName: "Rina Setiawan",
      headline: "Gentle Sugar Waxing & Body Care Specialist",
      bio: "Specializing in organic chamomile sugar waxing and post-wax soothing body rituals for sensitive skin. Applying for Kokuro verified partner status.",
      yearsExperience: 4,
      city: "Jakarta Timur",
      serviceAreas: "Rawamangun, Kelapa Gading, Tebet, Cawang",
      baseLatitude: -6.2024,
      baseLongitude: 106.8891,
      coverageRadiusKm: 15,
      verificationStatus: TherapistVerificationStatus.PENDING_REVIEW,
      ratingAvg: 0,
      reviewCount: 0,
      completedBookingsCount: 0,
      bankName: "BRI",
      bankAccountNumber: "004921883012",
      bankAccountHolder: "Rina Setiawan",
    },
  ];

  const therapistsBySlug: Record<string, { id: string; userId: string }> = {};

  for (const spec of therapistSpecs) {
    const user = await client.user.upsert({
      where: { email: spec.email },
      update: { fullName: spec.fullName, role: UserRole.THERAPIST },
      create: {
        email: spec.email,
        phone: spec.phone,
        passwordHash,
        fullName: spec.fullName,
        role: UserRole.THERAPIST,
        emailVerifiedAt: new Date("2026-01-15T08:00:00Z"),
      },
    });

    const isVerified =
      spec.verificationStatus === TherapistVerificationStatus.VERIFIED;

    const profile = await client.therapistProfile.upsert({
      where: { userId: user.id },
      update: {
        displayName: spec.displayName,
        headline: spec.headline,
        bio: spec.bio,
        yearsExperience: spec.yearsExperience,
        city: spec.city,
        serviceAreas: spec.serviceAreas,
        verificationStatus: spec.verificationStatus,
      },
      create: {
        userId: user.id,
        slug: spec.slug,
        displayName: spec.displayName,
        headline: spec.headline,
        bio: spec.bio,
        yearsExperience: spec.yearsExperience,
        city: spec.city,
        serviceAreas: spec.serviceAreas,
        baseLatitude: spec.baseLatitude,
        baseLongitude: spec.baseLongitude,
        coverageRadiusKm: spec.coverageRadiusKm,
        verificationStatus: spec.verificationStatus,
        verifiedAt: isVerified ? new Date("2026-01-20T10:00:00Z") : null,
        verifiedById: isVerified ? opsAdmin.id : null,
        ratingAvg: spec.ratingAvg,
        reviewCount: spec.reviewCount,
        completedBookingsCount: spec.completedBookingsCount,
        bankName: spec.bankName,
        bankAccountNumber: spec.bankAccountNumber,
        bankAccountHolder: spec.bankAccountHolder,
        isAcceptingBookings: isVerified,
      },
    });

    therapistsBySlug[spec.slug] = { id: profile.id, userId: user.id };

    // Weekly availability (Mon-Sat 09:00-20:00, Sun 10:00-18:00)
    for (let day = 0; day <= 6; day++) {
      await client.therapistAvailability.upsert({
        where: {
          therapistId_dayOfWeek: {
            therapistId: profile.id,
            dayOfWeek: day,
          },
        },
        update: {},
        create: {
          therapistId: profile.id,
          dayOfWeek: day,
          startTime: day === 0 ? "10:00" : "09:00",
          endTime: day === 0 ? "18:00" : "20:00",
          isActive: true,
        },
      });
    }

    // KYC documents (seed once per therapist)
    const existingDocs = await client.therapistDocument.count({
      where: { therapistId: profile.id },
    });
    if (existingDocs === 0) {
      await client.therapistDocument.createMany({
        data: [
          {
            therapistId: profile.id,
            type: KycDocumentType.NATIONAL_ID,
            title: "KTP Identity Verification",
            fileUrl: `/images/logo.png`,
            status: isVerified
              ? KycDocumentStatus.APPROVED
              : KycDocumentStatus.PENDING,
            reviewedById: isVerified ? opsAdmin.id : null,
            reviewedAt: isVerified ? new Date("2026-01-20T10:00:00Z") : null,
          },
          {
            therapistId: profile.id,
            type: KycDocumentType.CERTIFICATION,
            title: "Professional Beauty Practitioner Certificate",
            fileUrl: `/images/nail-hero.png`,
            status: isVerified
              ? KycDocumentStatus.APPROVED
              : KycDocumentStatus.PENDING,
            reviewedById: isVerified ? opsAdmin.id : null,
            reviewedAt: isVerified ? new Date("2026-01-20T10:00:00Z") : null,
          },
        ],
      });
    }

    // Portfolio items (seed once per therapist)
    const existingPortfolio = await client.therapistPortfolioItem.count({
      where: { therapistId: profile.id },
    });
    if (existingPortfolio === 0) {
      await client.therapistPortfolioItem.createMany({
        data: [
          {
            therapistId: profile.id,
            title: "Signature Home Session Showcase",
            caption: "Clean, sanitized mobile setup tailored to client preferences.",
            imageUrl: "/images/nail-hero.png",
            categorySlug: "nail-art",
            sortOrder: 1,
          },
          {
            therapistId: profile.id,
            title: "Editorial Detail Finish",
            caption: "Long-wear luxury finish crafted in the comfort of home.",
            imageUrl: "/images/lash-service.png",
            categorySlug: "lash-brow",
            sortOrder: 2,
          },
        ],
      });
    }
  }

  // 4. Beauty Service Categories (6 categories)
  const categorySpecs = [
    {
      slug: "nail-art",
      name: "Nail Art & Manicure",
      description:
        "Japanese gel extensions, bespoke hand-painted nail art, Russian manicure, and custom press-on fittings.",
      iconName: "Sparkles",
      imageUrl: "/images/nail-hero.png",
      defaultCommissionBps: 1500,
      sortOrder: 1,
    },
    {
      slug: "lash-brow",
      name: "Lash & Brow Studio",
      description:
        "Featherlight lash extensions, keratin lash lifts, and sculpted brow lamination at home.",
      iconName: "Eye",
      imageUrl: "/images/lash-service.png",
      defaultCommissionBps: 1500,
      sortOrder: 2,
    },
    {
      slug: "makeup-bridal",
      name: "Makeup & Bridal",
      description:
        "Soft-glam occasion makeup, graduation styling, editorial looks, and full on-location bridal beauty.",
      iconName: "Palette",
      imageUrl: "/images/press-on.png",
      defaultCommissionBps: 1800,
      sortOrder: 3,
    },
    {
      slug: "hair-styling",
      name: "Hair Styling & Blowout",
      description:
        "Signature volume blowouts, modern waves, bridal updos, and restorative scalp rituals delivered to your door.",
      iconName: "Scissors",
      imageUrl: "/images/testimonial-bg.png",
      defaultCommissionBps: 1500,
      sortOrder: 4,
    },
    {
      slug: "facial-skincare",
      name: "Facial & Skincare",
      description:
        "Barrier-safe hydration facials, lymphatic sculpting massage, and clinical home-glow treatments.",
      iconName: "Droplets",
      imageUrl: "/images/testimonial-bg.png",
      defaultCommissionBps: 1600,
      sortOrder: 5,
    },
    {
      slug: "spa-massage",
      name: "Home Spa & Massage",
      description:
        "Balinese aromatherapy massage, prenatal relaxation, and full body scrub rituals with sanitized mobile spa kits.",
      iconName: "Flower2",
      imageUrl: "/images/testimonial-bg.png",
      defaultCommissionBps: 1500,
      sortOrder: 6,
    },
  ];

  const categoriesBySlug: Record<string, string> = {};
  for (const cat of categorySpecs) {
    const record = await client.serviceCategory.upsert({
      where: { slug: cat.slug },
      update: {
        name: cat.name,
        description: cat.description,
        defaultCommissionBps: cat.defaultCommissionBps,
        sortOrder: cat.sortOrder,
      },
      create: cat,
    });
    categoriesBySlug[cat.slug] = record.id;
  }

  // 5. Commission Rules (global default + category override)
  const existingGlobalRule = await client.commissionRule.findFirst({
    where: { name: "Kokuro Standard Platform Commission (15%)" },
  });
  if (!existingGlobalRule) {
    await client.commissionRule.create({
      data: {
        name: "Kokuro Standard Platform Commission (15%)",
        categoryId: null,
        commissionBps: 1500,
        isActive: true,
        createdById: superAdmin.id,
      },
    });
  }

  const existingBridalRule = await client.commissionRule.findFirst({
    where: { name: "Makeup & Bridal Concierge Tier (18%)" },
  });
  if (!existingBridalRule) {
    await client.commissionRule.create({
      data: {
        name: "Makeup & Bridal Concierge Tier (18%)",
        categoryId: categoriesBySlug["makeup-bridal"],
        commissionBps: 1800,
        isActive: true,
        createdById: superAdmin.id,
      },
    });
  }

  // 6. Approved Services (10 services across all 6 categories)
  const serviceSpecs = [
    {
      slug: "japanese-gel-nail-art",
      categorySlug: "nail-art",
      name: "Japanese Gel Nail Art & Manicure",
      shortDescription:
        "Cuticle care, structured Japanese soft-gel overlay, and bespoke hand-painted accents.",
      description:
        "Full home-service manicure featuring gentle dry cuticle work, strengthening Japanese base gel, and custom minimalist or pearl accents with UV/LED curing.",
      durationMinutes: 90,
      suggestedPriceIdr: 265000,
      minPriceIdr: 200000,
      maxPriceIdr: 450000,
      imageUrl: "/images/nail-hero.png",
      isFeatured: true,
    },
    {
      slug: "custom-press-on-fitting",
      categorySlug: "nail-art",
      name: "Bespoke Press-On Sizing & Application",
      shortDescription:
        "Precision nail bed sizing, prep manicure, and seamless reusable press-on application.",
      description:
        "Ideal for events and busy schedules. Your therapist measures each nail bed, preps cuticles, and applies custom salon-grade reusable press-on nails.",
      durationMinutes: 60,
      suggestedPriceIdr: 185000,
      minPriceIdr: 150000,
      maxPriceIdr: 320000,
      imageUrl: "/images/press-on.png",
      isFeatured: true,
    },
    {
      slug: "wispy-volume-lash-extension",
      categorySlug: "lash-brow",
      name: "Wispy Volume Lash Extension",
      shortDescription:
        "Airy, customized eye-mapping lash set designed for natural elegance and soft retention.",
      description:
        "Tailored lash mapping using ultra-fine matte fibers and low-fume adhesive, performed on a portable ergonomic cushion right in your home.",
      durationMinutes: 105,
      suggestedPriceIdr: 320000,
      minPriceIdr: 250000,
      maxPriceIdr: 500000,
      imageUrl: "/images/lash-service.png",
      isFeatured: true,
    },
    {
      slug: "keratin-lash-lift-brow-lamination",
      categorySlug: "lash-brow",
      name: "Keratin Lash Lift & Brow Lamination",
      shortDescription:
        "Nourishing keratin curl for natural lashes paired with feathered brow lamination.",
      description:
        "Zero-extension enhancement that lifts natural lashes and shapes brows with conditioning keratin serums for 6–8 weeks of effortless polish.",
      durationMinutes: 75,
      suggestedPriceIdr: 275000,
      minPriceIdr: 220000,
      maxPriceIdr: 400000,
      imageUrl: "/images/lash-service.png",
      isFeatured: false,
    },
    {
      slug: "soft-glam-event-makeup",
      categorySlug: "makeup-bridal",
      name: "Soft-Glam Event Makeup",
      shortDescription:
        "Luminous skin-first complexion and long-wear event makeup for parties, engagements, or shoots.",
      description:
        "Includes hydrating skin prep, customized complexion matching, soft-defined eyes, and touch-up kit guidance using sanitized prestige cosmetics.",
      durationMinutes: 90,
      suggestedPriceIdr: 550000,
      minPriceIdr: 400000,
      maxPriceIdr: 1200000,
      imageUrl: "/images/press-on.png",
      isFeatured: true,
    },
    {
      slug: "bridal-trial-home-session",
      categorySlug: "makeup-bridal",
      name: "Bridal Makeup & Hair Consultation Trial",
      shortDescription:
        "Private in-home bridal beauty trial to test veil placement, lighting wear, and skin finish.",
      description:
        "Dedicated 2.5-hour session designing your wedding-day look with flash-photography checks and timeline planning.",
      durationMinutes: 150,
      suggestedPriceIdr: 1250000,
      minPriceIdr: 900000,
      maxPriceIdr: 2500000,
      imageUrl: "/images/testimonial-bg.png",
      isFeatured: false,
    },
    {
      slug: "signature-home-blowout-styling",
      categorySlug: "hair-styling",
      name: "Signature Blowout & Soft Waves",
      shortDescription:
        "Heat-protected glossy blowout or effortless modern waves styled at home.",
      description:
        "Includes smoothing serum prep, professional round-brush blowout or soft curling iron waves, and humidity-resistant mist.",
      durationMinutes: 60,
      suggestedPriceIdr: 240000,
      minPriceIdr: 180000,
      maxPriceIdr: 420000,
      imageUrl: "/images/testimonial-bg.png",
      isFeatured: false,
    },
    {
      slug: "hydraglow-barrier-facial",
      categorySlug: "facial-skincare",
      name: "HydraGlow Barrier Recovery Facial",
      shortDescription:
        "Deep gentle cleansing, enzyme exfoliation, and cooling lymphatic hydration ritual.",
      description:
        "Non-invasive esthetician facial focused on soothing redness, replenishing moisture, and lifting facial tension without harsh extractions.",
      durationMinutes: 75,
      suggestedPriceIdr: 340000,
      minPriceIdr: 260000,
      maxPriceIdr: 550000,
      imageUrl: "/images/testimonial-bg.png",
      isFeatured: true,
    },
    {
      slug: "balinese-aromatherapy-home-massage",
      categorySlug: "spa-massage",
      name: "Balinese Aromatherapy Home Massage",
      shortDescription:
        "90-minute restorative full-body massage using organic essential oils and warm towels.",
      description:
        "Therapist brings fresh linens, botanical massage oils, and calming aromatics to turn your bedroom into a serene sanctuary.",
      durationMinutes: 90,
      suggestedPriceIdr: 295000,
      minPriceIdr: 220000,
      maxPriceIdr: 480000,
      imageUrl: "/images/testimonial-bg.png",
      isFeatured: true,
    },
    {
      slug: "holistic-body-scrub-lulur",
      categorySlug: "spa-massage",
      name: "Botanical Body Polish & Lulur Ritual",
      shortDescription:
        "Gentle botanical exfoliation followed by warm moisturizing balm massage.",
      description:
        "Traditional Indonesian-inspired body brightening scrub with jasmine and rice extracts for luminous, velvety skin.",
      durationMinutes: 90,
      suggestedPriceIdr: 310000,
      minPriceIdr: 240000,
      maxPriceIdr: 480000,
      imageUrl: "/images/testimonial-bg.png",
      isFeatured: false,
    },
  ];

  const servicesBySlug: Record<string, { id: string; categoryId: string }> = {};
  for (const svc of serviceSpecs) {
    const categoryId = categoriesBySlug[svc.categorySlug];
    const record = await client.service.upsert({
      where: { slug: svc.slug },
      update: {
        name: svc.name,
        shortDescription: svc.shortDescription,
        description: svc.description,
        durationMinutes: svc.durationMinutes,
        suggestedPriceIdr: svc.suggestedPriceIdr,
        isFeatured: svc.isFeatured,
      },
      create: {
        categoryId,
        slug: svc.slug,
        name: svc.name,
        shortDescription: svc.shortDescription,
        description: svc.description,
        durationMinutes: svc.durationMinutes,
        suggestedPriceIdr: svc.suggestedPriceIdr,
        minPriceIdr: svc.minPriceIdr,
        maxPriceIdr: svc.maxPriceIdr,
        imageUrl: svc.imageUrl,
        isFeatured: svc.isFeatured,
        createdByUserId: superAdmin.id,
      },
    });
    servicesBySlug[svc.slug] = { id: record.id, categoryId };
  }

  // 7. Multi-Therapist Offerings (multiple therapists per popular service!)
  const therapistOfferings = [
    // Japanese Gel Nail Art offered by BOTH Ayumi and Clara
    {
      therapistSlug: "ayumi-tan",
      serviceSlug: "japanese-gel-nail-art",
      priceIdr: 280000,
      durationMinutes: 90,
      notes: "Includes Japanese sheer builder gel & up to 4 custom pearl/chrome accent nails.",
    },
    {
      therapistSlug: "clara-wijaya",
      serviceSlug: "japanese-gel-nail-art",
      priceIdr: 250000,
      durationMinutes: 85,
      notes: "Minimalist neutral tones, glazed chrome, and clean Russian cuticle prep.",
    },
    // Press-on offered by Ayumi & Clara
    {
      therapistSlug: "ayumi-tan",
      serviceSlug: "custom-press-on-fitting",
      priceIdr: 195000,
      durationMinutes: 60,
      notes: "Custom hand-painted reusable set with travel storage case.",
    },
    {
      therapistSlug: "clara-wijaya",
      serviceSlug: "custom-press-on-fitting",
      priceIdr: 175000,
      durationMinutes: 55,
      notes: "Fast event-ready sizing & glue/tab dual application kit.",
    },
    // Wispy Volume Lash offered by BOTH Ayumi and Hana
    {
      therapistSlug: "ayumi-tan",
      serviceSlug: "wispy-volume-lash-extension",
      priceIdr: 335000,
      durationMinutes: 105,
      notes: "Japanese anime/wispy mapping using 0.05mm ultra-soft matte lashes.",
    },
    {
      therapistSlug: "hana-kusuma",
      serviceSlug: "wispy-volume-lash-extension",
      priceIdr: 310000,
      durationMinutes: 100,
      notes: "Sensitive-eye low-fume adhesive + soothing under-eye collagen pads.",
    },
    // Lash lift & brow lamination by Hana
    {
      therapistSlug: "hana-kusuma",
      serviceSlug: "keratin-lash-lift-brow-lamination",
      priceIdr: 275000,
      durationMinutes: 75,
      notes: "Includes keratin tint & post-care spoolie serum.",
    },
    // Soft-Glam Makeup offered by BOTH Clara and Hana
    {
      therapistSlug: "clara-wijaya",
      serviceSlug: "soft-glam-event-makeup",
      priceIdr: 620000,
      durationMinutes: 90,
      notes: "Full editorial skin prep, false lashes, and portable ring-light setup.",
    },
    {
      therapistSlug: "hana-kusuma",
      serviceSlug: "soft-glam-event-makeup",
      priceIdr: 520000,
      durationMinutes: 85,
      notes: "Dewey skincare-first complexion ideal for sensitive or acne-prone skin.",
    },
    // Bridal trial by Clara
    {
      therapistSlug: "clara-wijaya",
      serviceSlug: "bridal-trial-home-session",
      priceIdr: 1300000,
      durationMinutes: 150,
      notes: "Includes detailed bridal lookbook notes & touch-up recommendations.",
    },
    // Hair blowout offered by BOTH Devi and Clara
    {
      therapistSlug: "devi-anggraini",
      serviceSlug: "signature-home-blowout-styling",
      priceIdr: 240000,
      durationMinutes: 60,
      notes: "Salon-grade ionic dryer + heat-protectant mist included.",
    },
    {
      therapistSlug: "clara-wijaya",
      serviceSlug: "signature-home-blowout-styling",
      priceIdr: 260000,
      durationMinutes: 60,
      notes: "Red-carpet soft waves ideal to pair with Soft-Glam Event Makeup.",
    },
    // Facial by Hana
    {
      therapistSlug: "hana-kusuma",
      serviceSlug: "hydraglow-barrier-facial",
      priceIdr: 350000,
      durationMinutes: 75,
      notes: "Dermatologist-tested fragrance-free ampoules & cold jade sculpting.",
    },
    // Spa & Massage by Devi
    {
      therapistSlug: "devi-anggraini",
      serviceSlug: "balinese-aromatherapy-home-massage",
      priceIdr: 295000,
      durationMinutes: 90,
      notes: "Choice of lavender, lemongrass, or frangipani organic oil blend.",
    },
    {
      therapistSlug: "devi-anggraini",
      serviceSlug: "holistic-body-scrub-lulur",
      priceIdr: 315000,
      durationMinutes: 90,
      notes: "Fresh botanical lulur paste + soothing body lotion finish.",
    },
  ];

  const therapistServicesMap: Record<string, { id: string; priceIdr: number }> = {};

  for (const offering of therapistOfferings) {
    const therapist = therapistsBySlug[offering.therapistSlug];
    const service = servicesBySlug[offering.serviceSlug];

    const record = await client.therapistService.upsert({
      where: {
        therapistId_serviceId: {
          therapistId: therapist.id,
          serviceId: service.id,
        },
      },
      update: {
        priceIdr: offering.priceIdr,
        durationMinutes: offering.durationMinutes,
        notes: offering.notes,
        isActive: true,
      },
      create: {
        therapistId: therapist.id,
        serviceId: service.id,
        priceIdr: offering.priceIdr,
        durationMinutes: offering.durationMinutes,
        notes: offering.notes,
        isActive: true,
      },
    });

    therapistServicesMap[`${offering.therapistSlug}:${offering.serviceSlug}`] = {
      id: record.id,
      priceIdr: record.priceIdr,
    };
  }

  // 8. Pending Service Proposals submitted by Therapists for Super Admin review
  const existingProposal1 = await client.serviceProposal.findFirst({
    where: { name: "Korean Glass-Skin Gua Sha Ritual" },
  });
  if (!existingProposal1) {
    await client.serviceProposal.create({
      data: {
        therapistId: therapistsBySlug["hana-kusuma"].id,
        categoryId: categoriesBySlug["facial-skincare"],
        name: "Korean Glass-Skin Gua Sha Ritual",
        description:
          "60-minute sculpting bian-stone gua sha and multi-molecular hyaluronic sheet infusion designed for instant pre-event glow at home.",
        durationMinutes: 60,
        proposedPriceIdr: 380000,
        rationale:
          "High customer demand from consultation messages asking for needle-free lifting facials before events.",
        sampleImageUrl: "/images/testimonial-bg.png",
        status: ServiceProposalStatus.PENDING,
      },
    });
  }

  const existingProposal2 = await client.serviceProposal.findFirst({
    where: { name: "Bridal White Henna & Body Shimmer Art" },
  });
  if (!existingProposal2) {
    await client.serviceProposal.create({
      data: {
        therapistId: therapistsBySlug["clara-wijaya"].id,
        categoryId: null,
        proposedCategoryName: "Bridal Henna & Body Art",
        name: "Bridal White Henna & Body Shimmer Art",
        description:
          "Intricate waterproof white henna hand adornment accented with cosmetic micro-pearls for akad and wedding ceremonies.",
        durationMinutes: 90,
        proposedPriceIdr: 450000,
        rationale:
          "Bridal makeup clients frequently request matching white henna on the same visit; no dedicated service exists yet on Kokuro.",
        sampleImageUrl: "/images/nail-hero.png",
        status: ServiceProposalStatus.PENDING,
      },
    });
  }

  // 9. Sample Bookings, Payments, Ledger Entries, Review & Safety Incident
  const ayumi = therapistsBySlug["ayumi-tan"];
  const clara = therapistsBySlug["clara-wijaya"];
  const nailService = servicesBySlug["japanese-gel-nail-art"];
  const makeupService = servicesBySlug["soft-glam-event-makeup"];
  const ayumiNailOffer = therapistServicesMap["ayumi-tan:japanese-gel-nail-art"];
  const claraMakeupOffer = therapistServicesMap["clara-wijaya:soft-glam-event-makeup"];

  // 9a. Completed Booking + Settled Payment + Double-Entry Ledger + 5-star Review
  const completedBreakdown = calculateCommission(ayumiNailOffer.priceIdr + 20000, 1500);
  const completedBooking = await client.booking.upsert({
    where: { bookingCode: "KKR-20261201-0001" },
    update: {},
    create: {
      bookingCode: "KKR-20261201-0001",
      customerId: customerAlya.id,
      therapistId: ayumi.id,
      therapistServiceId: ayumiNailOffer.id,
      serviceId: nailService.id,
      scheduledStart: new Date("2026-12-01T07:00:00Z"),
      scheduledEnd: new Date("2026-12-01T08:30:00Z"),
      status: BookingStatus.COMPLETED,
      areaLabel: "Kemang, Jakarta Selatan",
      exactAddress: "Jl. Kemang Raya No. 28B, Residence Cluster Dahlia Unit 4",
      addressNotes: "Security gate asks for visitor ID; mention Unit 4",
      latitude: -6.2615,
      longitude: 106.8144,
      arrivalPin: "3914",
      arrivalVerifiedAt: new Date("2026-12-01T06:58:00Z"),
      servicePriceIdr: ayumiNailOffer.priceIdr,
      travelFeeIdr: 20000,
      grossAmountIdr: completedBreakdown.grossAmountIdr,
      commissionBps: completedBreakdown.commissionBps,
      platformFeeIdr: completedBreakdown.platformFeeIdr,
      therapistNetIdr: completedBreakdown.therapistNetIdr,
      customerNotes: "Looking for milky white Japanese gel with delicate pearl accents.",
      completedAt: new Date("2026-12-01T08:35:00Z"),
    },
  });

  const completedPayment = await client.payment.upsert({
    where: { bookingId: completedBooking.id },
    update: {},
    create: {
      bookingId: completedBooking.id,
      idempotencyKey: "seed-pay-KKR-20261201-0001",
      provider: "kokuro_sandbox",
      providerReference: "SBX-TXN-20261201-0001",
      method: PaymentMethod.QRIS,
      amountIdr: completedBreakdown.grossAmountIdr,
      status: PaymentStatus.PAID,
      paidAt: new Date("2026-11-30T11:15:00Z"),
    },
  });

  const existingLedgerForCompleted = await client.ledgerEntry.count({
    where: { paymentId: completedPayment.id },
  });
  if (existingLedgerForCompleted === 0) {
    await client.ledgerEntry.createMany({
      data: [
        {
          bookingId: completedBooking.id,
          paymentId: completedPayment.id,
          therapistId: ayumi.id,
          entryType: LedgerEntryType.BOOKING_GROSS,
          direction: LedgerDirection.CREDIT,
          amountIdr: completedBreakdown.grossAmountIdr,
          description: "Gross customer payment for booking KKR-20261201-0001",
        },
        {
          bookingId: completedBooking.id,
          paymentId: completedPayment.id,
          therapistId: ayumi.id,
          entryType: LedgerEntryType.PLATFORM_COMMISSION,
          direction: LedgerDirection.CREDIT,
          amountIdr: completedBreakdown.platformFeeIdr,
          description: "Kokuro platform commission (15.00%) for KKR-20261201-0001",
        },
        {
          bookingId: completedBooking.id,
          paymentId: completedPayment.id,
          therapistId: ayumi.id,
          entryType: LedgerEntryType.THERAPIST_EARNING,
          direction: LedgerDirection.CREDIT,
          amountIdr: completedBreakdown.therapistNetIdr,
          description: "Net therapist earnings for booking KKR-20261201-0001",
        },
      ],
    });
  }

  await client.review.upsert({
    where: { bookingId: completedBooking.id },
    update: {},
    create: {
      bookingId: completedBooking.id,
      customerId: customerAlya.id,
      therapistId: ayumi.id,
      rating: 5,
      comment:
        "Ayumi arrived right on time, verified the PIN, and set up a spotless manicure station in my living room. My nails still look glossy two weeks later!",
      isPublished: true,
    },
  });

  // 9b. Confirmed Upcoming Booking (with 18% Bridal/Makeup category commission!)
  const confirmedBreakdown = calculateCommission(claraMakeupOffer.priceIdr + 25000, 1800);
  const confirmedBooking = await client.booking.upsert({
    where: { bookingCode: "KKR-20261210-0002" },
    update: {},
    create: {
      bookingCode: "KKR-20261210-0002",
      customerId: customerAlya.id,
      therapistId: clara.id,
      therapistServiceId: claraMakeupOffer.id,
      serviceId: makeupService.id,
      scheduledStart: new Date("2026-12-10T03:00:00Z"),
      scheduledEnd: new Date("2026-12-10T04:30:00Z"),
      status: BookingStatus.CONFIRMED,
      areaLabel: "Senopati, Jakarta Selatan",
      exactAddress: "Jl. Suryo No. 14, Apt Senopati Suites Tower A #1205",
      addressNotes: "Concierge will issue elevator access card upon showing Kokuro booking ID",
      latitude: -6.2351,
      longitude: 106.8099,
      arrivalPin: "4829",
      servicePriceIdr: claraMakeupOffer.priceIdr,
      travelFeeIdr: 25000,
      grossAmountIdr: confirmedBreakdown.grossAmountIdr,
      commissionBps: confirmedBreakdown.commissionBps,
      platformFeeIdr: confirmedBreakdown.platformFeeIdr,
      therapistNetIdr: confirmedBreakdown.therapistNetIdr,
      customerNotes: "Warm soft-glam look for evening engagement dinner.",
    },
  });

  await client.payment.upsert({
    where: { bookingId: confirmedBooking.id },
    update: {},
    create: {
      bookingId: confirmedBooking.id,
      idempotencyKey: "seed-pay-KKR-20261210-0002",
      provider: "kokuro_sandbox",
      providerReference: "SBX-TXN-20261210-0002",
      method: PaymentMethod.VIRTUAL_ACCOUNT,
      amountIdr: confirmedBreakdown.grossAmountIdr,
      status: PaymentStatus.PAID,
      paidAt: new Date("2026-12-06T09:00:00Z"),
    },
  });

  // 9c. Pending Payment Booking (address remains masked until paid)
  const pendingBreakdown = calculateCommission(ayumiNailOffer.priceIdr + 15000, 1500);
  await client.booking.upsert({
    where: { bookingCode: "KKR-20261212-0003" },
    update: {},
    create: {
      bookingCode: "KKR-20261212-0003",
      customerId: customerMika.id,
      therapistId: ayumi.id,
      therapistServiceId: ayumiNailOffer.id,
      serviceId: nailService.id,
      scheduledStart: new Date("2026-12-12T06:00:00Z"),
      scheduledEnd: new Date("2026-12-12T07:30:00Z"),
      status: BookingStatus.PENDING_PAYMENT,
      areaLabel: "Menteng, Jakarta Pusat",
      exactAddress: "Jl. Teuku Umar No. 41, Menteng",
      addressNotes: "Ring bell at white wooden gate",
      latitude: -6.1931,
      longitude: 106.8325,
      arrivalPin: "7510",
      servicePriceIdr: ayumiNailOffer.priceIdr,
      travelFeeIdr: 15000,
      grossAmountIdr: pendingBreakdown.grossAmountIdr,
      commissionBps: pendingBreakdown.commissionBps,
      platformFeeIdr: pendingBreakdown.platformFeeIdr,
      therapistNetIdr: pendingBreakdown.therapistNetIdr,
    },
  });

  // 10. Consultation Thread & Messages
  const existingThread = await client.consultationThread.findFirst({
    where: {
      customerId: customerAlya.id,
      therapistId: ayumi.id,
    },
  });
  if (!existingThread) {
    const thread = await client.consultationThread.create({
      data: {
        customerId: customerAlya.id,
        therapistId: ayumi.id,
        serviceId: nailService.id,
        bookingId: completedBooking.id,
        subject: "Nail art shade consultation before home appointment",
        status: ConsultationStatus.OPEN,
      },
    });
    await client.consultationMessage.createMany({
      data: [
        {
          threadId: thread.id,
          senderId: customerAlya.id,
          body: "Hi Ayumi! Can we do sheer baby-blue cat-eye gel with tiny pearls for my weekend brunch?",
        },
        {
          threadId: thread.id,
          senderId: ayumi.userId,
          body: "Hi Alya! Absolutely — I have Japanese sheer sky-blue magnetic gel and micro-pearls in my portable kit. Looking forward to visiting you!",
        },
      ],
    });
  }

  // 11. Payout Request from Ayumi (pending Finance/Super Admin review)
  const existingPayout = await client.payoutRequest.findFirst({
    where: { therapistId: ayumi.id },
  });
  if (!existingPayout) {
    await client.payoutRequest.create({
      data: {
        therapistId: ayumi.id,
        amountIdr: 150000,
        bankName: "BCA",
        bankAccountNumber: "5210984412",
        bankAccountHolder: "Ayumi Tan",
        status: PayoutStatus.REQUESTED,
      },
    });
  }

  // 12. Sample Resolved Safety Check-In Log + Audit Logs
  const existingIncident = await client.safetyIncident.findFirst({
    where: { bookingId: completedBooking.id },
  });
  if (!existingIncident) {
    await client.safetyIncident.create({
      data: {
        bookingId: completedBooking.id,
        reporterId: customerAlya.id,
        severity: SafetySeverity.LOW,
        category: "BUILDING_ACCESS_ASSISTANCE",
        description:
          "Apartment lobby required confirmation call from Kokuro support to clear therapist visitor pass.",
        latitude: -6.2615,
        longitude: 106.8144,
        status: SafetyIncidentStatus.RESOLVED,
        assignedToId: opsAdmin.id,
        resolutionNote: "Operations contacted building lobby; therapist checked in smoothly with arrival PIN.",
        resolvedAt: new Date("2026-12-01T07:02:00Z"),
      },
    });
  }

  const existingAudit = await client.auditLog.count();
  if (existingAudit === 0) {
    await client.auditLog.createMany({
      data: [
        {
          actorId: superAdmin.id,
          actorRole: UserRole.SUPER_ADMIN,
          action: "COMMISSION_RULE_CREATED",
          entityType: "CommissionRule",
          metadata: JSON.stringify({
            name: "Makeup & Bridal Concierge Tier (18%)",
            commissionBps: 1800,
          }),
        },
        {
          actorId: opsAdmin.id,
          actorRole: UserRole.OPS_ADMIN,
          action: "THERAPIST_VERIFIED",
          entityType: "TherapistProfile",
          entityId: ayumi.id,
          metadata: JSON.stringify({ therapist: "Ayumi Tan", kycApproved: true }),
        },
      ],
    });
  }

  // 13. Editorial Beauty Articles
  const articleSpecs = [
    {
      slug: "preparing-your-home-for-a-luxury-beauty-visit",
      title: "How to Prepare Your Home for a Luxury Mobile Beauty Session",
      excerpt:
        "Simple lighting, seating, and hygiene tips to turn your living room into a tranquil beauty space in five minutes.",
      content:
        "Kokuro therapists arrive with fully sanitized tools, portable lighting, and fresh linens. Choosing a bright corner near an electrical outlet and having clean hands or freshly cleansed skin lets your therapist focus entirely on artistry and relaxation.",
      coverImageUrl: "/images/nail-hero.png",
      categoryTag: "Home Beauty Guide",
      authorId: superAdmin.id,
      isPublished: true,
      publishedAt: new Date("2026-11-20T08:00:00Z"),
    },
    {
      slug: "why-therapist-choice-and-safety-pin-matter",
      title: "Why Choosing Your Own Verified Therapist Changes Home Beauty",
      excerpt:
        "Inside Kokuro's multi-therapist marketplace, KYC verification, masked addresses, and 4-digit arrival PIN safety protocol.",
      content:
        "Great beauty care is personal. On Kokuro Beauty Space, you never get randomly assigned a stranger — you browse verified portfolios, consult directly before booking, and welcome your therapist with our 4-digit arrival verification PIN.",
      coverImageUrl: "/images/lash-service.png",
      categoryTag: "Trust & Safety",
      authorId: opsAdmin.id,
      isPublished: true,
      publishedAt: new Date("2026-11-28T08:00:00Z"),
    },
  ];

  for (const article of articleSpecs) {
    await client.article.upsert({
      where: { slug: article.slug },
      update: { title: article.title, excerpt: article.excerpt },
      create: article,
    });
  }

  return {
    users: {
      superAdminId: superAdmin.id,
      opsAdminId: opsAdmin.id,
      financeAdminId: financeAdmin.id,
      customerAlyaId: customerAlya.id,
      customerMikaId: customerMika.id,
    },
    therapistsBySlug,
    categoriesBySlug,
    servicesBySlug,
  };
}

// Run directly when invoked via `npm run db:seed`
const isDirectRun =
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].endsWith("seed.ts");

if (isDirectRun) {
  seedDatabase()
    .then(() => {
      console.log("Kokuro Beauty Space database seeded successfully.");
    })
    .catch((error) => {
      console.error("Failed to seed database:", error);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
