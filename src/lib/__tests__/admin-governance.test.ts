import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  LedgerEntryType,
  PayoutStatus,
  PrismaClient,
  ServiceProposalStatus,
  TherapistVerificationStatus,
} from "@prisma/client";
import { seedDatabase } from "../../../prisma/seed";
import {
  AdminDomainError,
  reviewPayoutRequest,
  reviewServiceProposal,
  reviewTherapistKyc,
  updateUserGovernance,
} from "../admin";
import { AuthorizationError, AuthUser } from "../auth";
import { submitNewServiceProposal } from "../therapist";

const prisma = new PrismaClient();

describe("Admin Control Center: Super Admin proposal approvals, KYC, payouts & RBAC boundaries", () => {
  let superAdmin: AuthUser;
  let opsAdmin: AuthUser;
  let financeAdmin: AuthUser;
  const cleanupProposalIds: string[] = [];
  const cleanupServiceIds: string[] = [];
  const cleanupCategoryIds: string[] = [];
  const cleanupPayoutIds: string[] = [];

  beforeAll(async () => {
    await seedDatabase(prisma);
    const [sa, ops, fin] = await Promise.all([
      prisma.user.findUniqueOrThrow({ where: { email: "superadmin@kokuro.id" } }),
      prisma.user.findUniqueOrThrow({ where: { email: "ops@kokuro.id" } }),
      prisma.user.findUniqueOrThrow({ where: { email: "finance@kokuro.id" } }),
    ]);

    const toAuthUser = (u: typeof sa): AuthUser => ({
      id: u.id,
      email: u.email,
      fullName: u.fullName,
      phone: u.phone,
      avatarUrl: u.avatarUrl,
      role: u.role,
      therapistProfileId: null,
      therapistVerificationStatus: null,
    });

    superAdmin = toAuthUser(sa);
    opsAdmin = toAuthUser(ops);
    financeAdmin = toAuthUser(fin);
  });

  afterAll(async () => {
    for (const id of cleanupProposalIds) {
      await prisma.serviceProposal.deleteMany({ where: { id } });
    }
    for (const id of cleanupServiceIds) {
      await prisma.therapistService.deleteMany({ where: { serviceId: id } });
      await prisma.service.deleteMany({ where: { id } });
    }
    for (const id of cleanupCategoryIds) {
      await prisma.serviceCategory.deleteMany({ where: { id } });
    }
    for (const id of cleanupPayoutIds) {
      await prisma.ledgerEntry.deleteMany({ where: { payoutRequestId: id } });
      await prisma.payoutRequest.deleteMany({ where: { id } });
    }
    // Restore Rina to PENDING_REVIEW if modified during KYC test
    await prisma.therapistProfile.updateMany({
      where: { slug: "rina-setiawan" },
      data: {
        verificationStatus: TherapistVerificationStatus.PENDING_REVIEW,
        isAcceptingBookings: false,
      },
    });
    await prisma.$disconnect();
  });

  it("allows only SUPER_ADMIN to approve a new therapist service proposal and auto-publishes category, service & therapist link", async () => {
    const hana = await prisma.user.findUniqueOrThrow({
      where: { email: "hana.therapist@kokuro.id" },
      include: { therapistProfile: true },
    });

    const proposal = await submitNewServiceProposal(
      {
        id: hana.id,
        role: hana.role,
        therapistProfileId: hana.therapistProfile!.id,
      },
      {
        categoryId: null,
        proposedCategoryName: "Holistic Lymphatic Sculpting",
        name: "Buccal Sculpting Home Facial",
        description:
          "Deep intra-oral facial sculpting massage relieving jaw tension and lifting cheekbones at home.",
        durationMinutes: 60,
        proposedPriceIdr: 420_000,
        rationale: "Unique luxury treatment not yet listed on Kokuro.",
      }
    );
    cleanupProposalIds.push(proposal.id);

    // RBAC check: OPS_ADMIN and FINANCE_ADMIN MUST NOT approve service proposals
    await expect(
      reviewServiceProposal(opsAdmin, proposal.id, {
        decision: "APPROVED",
        reviewNote: "Unauthorized attempt",
      })
    ).rejects.toThrow(AuthorizationError);

    await expect(
      reviewServiceProposal(financeAdmin, proposal.id, {
        decision: "APPROVED",
        reviewNote: "Unauthorized attempt",
      })
    ).rejects.toThrow(AuthorizationError);

    // SUPER_ADMIN approval succeeds and publishes category + service + therapist link
    const approved = await reviewServiceProposal(superAdmin, proposal.id, {
      decision: "APPROVED",
      reviewNote: "Great addition to Kokuro!",
    });

    expect(approved.proposal.status).toBe(ServiceProposalStatus.APPROVED);
    expect(approved.publishedService).not.toBeNull();
    cleanupServiceIds.push(approved.publishedService!.id);
    cleanupCategoryIds.push(approved.publishedService!.categoryId);

    const autoOffer = await prisma.therapistService.findUnique({
      where: {
        therapistId_serviceId: {
          therapistId: hana.therapistProfile!.id,
          serviceId: approved.publishedService!.id,
        },
      },
    });
    expect(autoOffer).not.toBeNull();
    expect(autoOffer!.isActive).toBe(true);
  });

  it("allows OPS_ADMIN to verify pending therapist KYC while blocking FINANCE_ADMIN", async () => {
    const rina = await prisma.therapistProfile.findUniqueOrThrow({
      where: { slug: "rina-setiawan" },
    });

    await expect(
      reviewTherapistKyc(financeAdmin, rina.id, {
        decision: "VERIFIED",
        reviewNote: "Finance cannot verify KYC",
      })
    ).rejects.toThrow(AuthorizationError);

    const verified = await reviewTherapistKyc(opsAdmin, rina.id, {
      decision: "VERIFIED",
      reviewNote: "KTP & beauty certificate verified.",
    });
    expect(verified.verificationStatus).toBe(
      TherapistVerificationStatus.VERIFIED
    );
    expect(verified.isAcceptingBookings).toBe(true);
  });

  it("allows FINANCE_ADMIN to disburse payouts and posts PAYOUT_DEBIT ledger entry, while blocking OPS_ADMIN", async () => {
    const ayumi = await prisma.therapistProfile.findUniqueOrThrow({
      where: { slug: "ayumi-tan" },
    });

    const testPayout = await prisma.payoutRequest.create({
      data: {
        therapistId: ayumi.id,
        amountIdr: 55_000,
        bankName: "BCA",
        bankAccountNumber: "5210984412",
        bankAccountHolder: "Ayumi Tan",
        status: PayoutStatus.REQUESTED,
      },
    });
    cleanupPayoutIds.push(testPayout.id);

    await expect(
      reviewPayoutRequest(opsAdmin, testPayout.id, {
        decision: "PAID",
        reviewNote: "",
        transferReference: "",
      })
    ).rejects.toThrow(AuthorizationError);

    const paid = await reviewPayoutRequest(financeAdmin, testPayout.id, {
      decision: "PAID",
      reviewNote: "Disbursed via BCA batch",
      transferReference: "BCA-TEST-9001",
    });
    expect(paid.status).toBe(PayoutStatus.PAID);

    const debitEntry = await prisma.ledgerEntry.findFirst({
      where: {
        payoutRequestId: testPayout.id,
        entryType: LedgerEntryType.PAYOUT_DEBIT,
      },
    });
    expect(debitEntry).not.toBeNull();
    expect(debitEntry!.amountIdr).toBe(55_000);
  });

  it("prevents Super Admin from accidentally suspending or demoting their own account", async () => {
    await expect(
      updateUserGovernance(superAdmin, superAdmin.id, { isActive: false })
    ).rejects.toThrow(AdminDomainError);

    await expect(
      updateUserGovernance(superAdmin, superAdmin.id, { role: "CUSTOMER" })
    ).rejects.toThrow(AdminDomainError);
  });
});
