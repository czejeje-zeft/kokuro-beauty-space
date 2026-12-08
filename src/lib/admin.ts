import {
  KycDocumentStatus,
  LedgerDirection,
  LedgerEntryType,
  PayoutStatus,
  SafetyIncidentStatus,
  ServiceProposalStatus,
  TherapistVerificationStatus,
  UserRole,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { assertRoles, AuthUser } from "@/lib/auth";
import { slugify } from "@/lib/security";
import type {
  CreateCategoryInput,
  CreateCommissionRuleInput,
  ReviewPayoutInput,
  ReviewServiceProposalInput,
  ReviewTherapistKycInput,
  UpdateSafetyIncidentInput,
  UpdateUserGovernanceInput,
} from "@/lib/validators/admin";

export class AdminDomainError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode: number = 400) {
    super(message);
    this.name = "AdminDomainError";
    this.statusCode = statusCode;
  }
}

/**
 * Super Admin approves or declines a therapist's new beauty service proposal.
 * On approval:
 * - Creates the proposed ServiceCategory automatically if the therapist proposed a brand-new specialty
 * - Publishes the new Service to the active Kokuro catalog
 * - Auto-links a TherapistService for the proposing therapist at their proposed rate
 * - Stamps proposal APPROVED and writes an immutable AuditLog
 */
export async function reviewServiceProposal(
  admin: AuthUser,
  proposalId: string,
  input: ReviewServiceProposalInput,
  ipAddress?: string | null
) {
  assertRoles(admin, [UserRole.SUPER_ADMIN]);

  return prisma.$transaction(async (tx) => {
    const proposal = await tx.serviceProposal.findUnique({
      where: { id: proposalId },
      include: {
        category: true,
        therapist: { select: { id: true, displayName: true } },
      },
    });

    if (!proposal) {
      throw new AdminDomainError("Service proposal not found", 404);
    }

    if (proposal.status !== ServiceProposalStatus.PENDING) {
      throw new AdminDomainError(
        `Proposal has already been ${proposal.status.toLowerCase()}`,
        409
      );
    }

    const now = new Date();

    if (input.decision === "DECLINED") {
      const declined = await tx.serviceProposal.update({
        where: { id: proposal.id },
        data: {
          status: ServiceProposalStatus.DECLINED,
          reviewedById: admin.id,
          reviewedAt: now,
          reviewNote:
            input.reviewNote || "Declined during Super Admin catalog review.",
        },
      });

      await recordAuditLog(
        {
          actorId: admin.id,
          actorRole: admin.role,
          action: "SERVICE_PROPOSAL_DECLINED",
          entityType: "ServiceProposal",
          entityId: proposal.id,
          metadata: {
            proposalName: proposal.name,
            therapist: proposal.therapist.displayName,
            reviewNote: declined.reviewNote,
          },
          ipAddress,
        },
        tx
      );

      return { proposal: declined, publishedService: null };
    }

    // APPROVED -> resolve or create ServiceCategory
    let categoryId = proposal.categoryId;
    if (!categoryId) {
      const categoryName =
        proposal.proposedCategoryName?.trim() || "Specialty Beauty";
      const baseCatSlug = slugify(categoryName) || "specialty-beauty";
      const existingCat = await tx.serviceCategory.findUnique({
        where: { slug: baseCatSlug },
      });

      if (existingCat) {
        categoryId = existingCat.id;
      } else {
        const createdCat = await tx.serviceCategory.create({
          data: {
            slug: baseCatSlug,
            name: categoryName,
            description: `Curated home-service treatments in ${categoryName}.`,
            imageUrl: proposal.sampleImageUrl ?? "/images/nail-hero.png",
            isActive: true,
            sortOrder: 99,
          },
        });
        categoryId = createdCat.id;
      }
    }

    const baseServiceSlug = slugify(proposal.name) || "new-service";
    const slugCollision = await tx.service.findUnique({
      where: { slug: baseServiceSlug },
      select: { id: true },
    });
    const finalServiceSlug = slugCollision
      ? `${baseServiceSlug}-${proposal.id.slice(-4).toLowerCase()}`
      : baseServiceSlug;

    const suggestedPriceIdr =
      input.suggestedPriceIdr ?? proposal.proposedPriceIdr;
    const minPriceIdr =
      input.minPriceIdr ??
      Math.max(25_000, Math.round((suggestedPriceIdr * 0.7) / 5000) * 5000);
    const maxPriceIdr =
      input.maxPriceIdr ??
      Math.max(
        suggestedPriceIdr,
        Math.round((suggestedPriceIdr * 1.6) / 5000) * 5000
      );

    const publishedService = await tx.service.create({
      data: {
        categoryId,
        slug: finalServiceSlug,
        name: proposal.name,
        shortDescription: proposal.description.slice(0, 160),
        description: proposal.description,
        durationMinutes: proposal.durationMinutes,
        suggestedPriceIdr,
        minPriceIdr,
        maxPriceIdr,
        imageUrl: proposal.sampleImageUrl ?? "/images/testimonial-bg.png",
        isActive: true,
        isFeatured: false,
        createdByUserId: admin.id,
      },
    });

    // Auto-enable the approved service for the proposing therapist
    await tx.therapistService.create({
      data: {
        therapistId: proposal.therapistId,
        serviceId: publishedService.id,
        priceIdr: Math.min(
          maxPriceIdr,
          Math.max(minPriceIdr, proposal.proposedPriceIdr)
        ),
        durationMinutes: proposal.durationMinutes,
        notes: "Originating specialist for this Kokuro service.",
        isActive: true,
      },
    });

    const approvedProposal = await tx.serviceProposal.update({
      where: { id: proposal.id },
      data: {
        status: ServiceProposalStatus.APPROVED,
        categoryId,
        approvedServiceId: publishedService.id,
        reviewedById: admin.id,
        reviewedAt: now,
        reviewNote:
          input.reviewNote || "Approved and published to live Kokuro catalog.",
      },
    });

    await recordAuditLog(
      {
        actorId: admin.id,
        actorRole: admin.role,
        action: "SERVICE_PROPOSAL_APPROVED",
        entityType: "ServiceProposal",
        entityId: proposal.id,
        metadata: {
          proposalName: proposal.name,
          publishedServiceId: publishedService.id,
          publishedServiceSlug: publishedService.slug,
          therapist: proposal.therapist.displayName,
        },
        ipAddress,
      },
      tx
    );

    return { proposal: approvedProposal, publishedService };
  });
}

/**
 * Ops Admin or Super Admin verifies, rejects, or suspends a therapist's KYC profile.
 */
export async function reviewTherapistKyc(
  admin: AuthUser,
  therapistId: string,
  input: ReviewTherapistKycInput,
  ipAddress?: string | null
) {
  assertRoles(admin, [UserRole.OPS_ADMIN, UserRole.SUPER_ADMIN]);

  return prisma.$transaction(async (tx) => {
    const profile = await tx.therapistProfile.findUnique({
      where: { id: therapistId },
    });

    if (!profile) {
      throw new AdminDomainError("Therapist profile not found", 404);
    }

    const now = new Date();
    const isVerified = input.decision === "VERIFIED";

    const updated = await tx.therapistProfile.update({
      where: { id: therapistId },
      data: {
        verificationStatus: input.decision as TherapistVerificationStatus,
        verifiedAt: isVerified ? now : null,
        verifiedById: isVerified ? admin.id : profile.verifiedById,
        rejectionReason: isVerified ? null : input.reviewNote || null,
        isAcceptingBookings: isVerified,
      },
    });

    if (isVerified || input.decision === "REJECTED") {
      await tx.therapistDocument.updateMany({
        where: { therapistId, status: KycDocumentStatus.PENDING },
        data: {
          status: isVerified
            ? KycDocumentStatus.APPROVED
            : KycDocumentStatus.REJECTED,
          reviewedById: admin.id,
          reviewedAt: now,
          reviewNote: input.reviewNote || null,
        },
      });
    }

    await recordAuditLog(
      {
        actorId: admin.id,
        actorRole: admin.role,
        action: `THERAPIST_KYC_${input.decision}`,
        entityType: "TherapistProfile",
        entityId: therapistId,
        metadata: {
          displayName: profile.displayName,
          decision: input.decision,
          reviewNote: input.reviewNote || null,
        },
        ipAddress,
      },
      tx
    );

    return updated;
  });
}

/**
 * Super Admin creates a new global beauty category.
 */
export async function createBeautyCategory(
  admin: AuthUser,
  input: CreateCategoryInput,
  ipAddress?: string | null
) {
  assertRoles(admin, [UserRole.SUPER_ADMIN]);

  const slug = slugify(input.name);
  if (!slug) {
    throw new AdminDomainError("Invalid category name", 400);
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.serviceCategory.findUnique({ where: { slug } });
    if (existing) {
      throw new AdminDomainError("A beauty category with this name already exists", 409);
    }

    const count = await tx.serviceCategory.count();
    const category = await tx.serviceCategory.create({
      data: {
        slug,
        name: input.name,
        description: input.description,
        defaultCommissionBps: input.defaultCommissionBps ?? null,
        imageUrl: "/images/nail-hero.png",
        sortOrder: count + 1,
        isActive: true,
      },
    });

    await recordAuditLog(
      {
        actorId: admin.id,
        actorRole: admin.role,
        action: "CATEGORY_CREATED",
        entityType: "ServiceCategory",
        entityId: category.id,
        metadata: {
          name: category.name,
          slug: category.slug,
          defaultCommissionBps: category.defaultCommissionBps,
        },
        ipAddress,
      },
      tx
    );

    return category;
  });
}

/**
 * Super Admin sets a new global or category-specific commission rate rule.
 */
export async function createCommissionRule(
  admin: AuthUser,
  input: CreateCommissionRuleInput,
  ipAddress?: string | null
) {
  assertRoles(admin, [UserRole.SUPER_ADMIN]);

  return prisma.$transaction(async (tx) => {
    const scopeCategoryId = input.categoryId ?? null;
    if (scopeCategoryId) {
      const cat = await tx.serviceCategory.findUnique({
        where: { id: scopeCategoryId },
        select: { id: true },
      });
      if (!cat) {
        throw new AdminDomainError("Category not found", 404);
      }
    }

    // Deactivate prior active rule for the same scope
    await tx.commissionRule.updateMany({
      where: {
        categoryId: scopeCategoryId,
        isActive: true,
      },
      data: {
        isActive: false,
        effectiveTo: new Date(),
      },
    });

    const rule = await tx.commissionRule.create({
      data: {
        name: input.name,
        categoryId: scopeCategoryId,
        commissionBps: input.commissionBps,
        isActive: true,
        createdById: admin.id,
      },
      include: { category: { select: { name: true } } },
    });

    if (!scopeCategoryId) {
      await tx.platformSetting.upsert({
        where: { key: "default_commission_bps" },
        update: { value: String(input.commissionBps) },
        create: {
          key: "default_commission_bps",
          value: String(input.commissionBps),
        },
      });
    }

    await recordAuditLog(
      {
        actorId: admin.id,
        actorRole: admin.role,
        action: "COMMISSION_RULE_UPDATED",
        entityType: "CommissionRule",
        entityId: rule.id,
        metadata: {
          name: rule.name,
          categoryId: scopeCategoryId,
          commissionBps: rule.commissionBps,
        },
        ipAddress,
      },
      tx
    );

    return rule;
  });
}

/**
 * Finance Admin or Super Admin approves, disburses (PAID), or rejects a therapist payout request.
 * Marking PAID idempotently writes a PAYOUT_DEBIT entry into the immutable ledger.
 */
export async function reviewPayoutRequest(
  admin: AuthUser,
  payoutId: string,
  input: ReviewPayoutInput,
  ipAddress?: string | null
) {
  assertRoles(admin, [UserRole.FINANCE_ADMIN, UserRole.SUPER_ADMIN]);

  return prisma.$transaction(async (tx) => {
    const payout = await tx.payoutRequest.findUnique({
      where: { id: payoutId },
      include: { therapist: { select: { id: true, displayName: true } } },
    });

    if (!payout) {
      throw new AdminDomainError("Payout request not found", 404);
    }

    if (
      payout.status === PayoutStatus.PAID ||
      payout.status === PayoutStatus.REJECTED
    ) {
      throw new AdminDomainError(
        `Payout request is already finalized (${payout.status})`,
        409
      );
    }

    const now = new Date();
    const nextStatus = input.decision as PayoutStatus;
    const transferRef =
      input.transferReference ||
      (nextStatus === PayoutStatus.PAID
        ? `KKR-PO-${payout.id.slice(-6).toUpperCase()}`
        : null);

    const updated = await tx.payoutRequest.update({
      where: { id: payout.id },
      data: {
        status: nextStatus,
        reviewedById: admin.id,
        reviewedAt: now,
        reviewNote: input.reviewNote || null,
        paidAt: nextStatus === PayoutStatus.PAID ? now : null,
        transferReference: transferRef,
      },
    });

    if (nextStatus === PayoutStatus.PAID) {
      const existingDebit = await tx.ledgerEntry.findFirst({
        where: {
          payoutRequestId: payout.id,
          entryType: LedgerEntryType.PAYOUT_DEBIT,
        },
      });

      if (!existingDebit) {
        await tx.ledgerEntry.create({
          data: {
            payoutRequestId: payout.id,
            therapistId: payout.therapistId,
            entryType: LedgerEntryType.PAYOUT_DEBIT,
            direction: LedgerDirection.DEBIT,
            amountIdr: payout.amountIdr,
            description: `Payout disbursed to ${payout.bankName} (${transferRef})`,
          },
        });
      }
    }

    await recordAuditLog(
      {
        actorId: admin.id,
        actorRole: admin.role,
        action: `PAYOUT_${nextStatus}`,
        entityType: "PayoutRequest",
        entityId: payout.id,
        metadata: {
          therapist: payout.therapist.displayName,
          amountIdr: payout.amountIdr,
          transferReference: transferRef,
        },
        ipAddress,
      },
      tx
    );

    return updated;
  });
}

/**
 * Ops Admin or Super Admin updates/resolves an active-visit Safety SOS incident.
 */
export async function updateSafetyIncident(
  admin: AuthUser,
  incidentId: string,
  input: UpdateSafetyIncidentInput,
  ipAddress?: string | null
) {
  assertRoles(admin, [UserRole.OPS_ADMIN, UserRole.SUPER_ADMIN]);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.safetyIncident.findUnique({
      where: { id: incidentId },
    });
    if (!existing) {
      throw new AdminDomainError("Safety incident not found", 404);
    }

    const nextStatus = input.status as SafetyIncidentStatus;
    const updated = await tx.safetyIncident.update({
      where: { id: incidentId },
      data: {
        status: nextStatus,
        assignedToId: admin.id,
        resolutionNote: input.resolutionNote || existing.resolutionNote,
        resolvedAt:
          nextStatus === SafetyIncidentStatus.RESOLVED
            ? new Date()
            : existing.resolvedAt,
      },
    });

    await recordAuditLog(
      {
        actorId: admin.id,
        actorRole: admin.role,
        action: `SAFETY_INCIDENT_${nextStatus}`,
        entityType: "SafetyIncident",
        entityId: incidentId,
        metadata: {
          bookingId: existing.bookingId,
          resolutionNote: updated.resolutionNote,
        },
        ipAddress,
      },
      tx
    );

    return updated;
  });
}

/**
 * Super Admin updates user role or active status, preventing self-lockout
 * and immediately revoking sessions if an account is suspended.
 */
export async function updateUserGovernance(
  admin: AuthUser,
  targetUserId: string,
  input: UpdateUserGovernanceInput,
  ipAddress?: string | null
) {
  assertRoles(admin, [UserRole.SUPER_ADMIN]);

  if (targetUserId === admin.id) {
    if (input.isActive === false) {
      throw new AdminDomainError("You cannot suspend your own Super Admin account", 400);
    }
    if (input.role && input.role !== UserRole.SUPER_ADMIN) {
      throw new AdminDomainError("You cannot demote your own Super Admin role", 400);
    }
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findUnique({ where: { id: targetUserId } });
    if (!existing) {
      throw new AdminDomainError("User not found", 404);
    }

    const updated = await tx.user.update({
      where: { id: targetUserId },
      data: {
        ...(input.role ? { role: input.role as UserRole } : {}),
        ...(typeof input.isActive === "boolean"
          ? { isActive: input.isActive }
          : {}),
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
      },
    });

    if (input.isActive === false) {
      await tx.session.deleteMany({ where: { userId: targetUserId } });
    }

    await recordAuditLog(
      {
        actorId: admin.id,
        actorRole: admin.role,
        action: "USER_GOVERNANCE_UPDATED",
        entityType: "User",
        entityId: targetUserId,
        metadata: {
          previousRole: existing.role,
          nextRole: updated.role,
          previousActive: existing.isActive,
          nextActive: updated.isActive,
        },
        ipAddress,
      },
      tx
    );

    return updated;
  });
}
