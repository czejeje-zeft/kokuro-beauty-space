import {
  BookingStatus,
  PayoutStatus,
  ServiceProposalStatus,
  UserRole,
} from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { AuthUser } from "@/lib/auth";
import { getTherapistWalletSummary } from "@/lib/ledger";
import type {
  AdvanceBookingLifecycleInput,
  CreatePayoutRequestInput,
  CreateServiceProposalInput,
  UpsertTherapistServiceInput,
} from "@/lib/validators/therapist";

export class TherapistDomainError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode: number = 400) {
    super(message);
    this.name = "TherapistDomainError";
    this.statusCode = statusCode;
  }
}

const ALLOWED_LIFECYCLE_TRANSITIONS: Partial<
  Record<BookingStatus, readonly BookingStatus[]>
> = {
  [BookingStatus.CONFIRMED]: [
    BookingStatus.THERAPIST_EN_ROUTE,
    BookingStatus.CANCELLED,
  ],
  [BookingStatus.THERAPIST_EN_ROUTE]: [
    BookingStatus.ARRIVED,
    BookingStatus.CANCELLED,
  ],
  [BookingStatus.ARRIVED]: [BookingStatus.IN_PROGRESS],
  [BookingStatus.IN_PROGRESS]: [BookingStatus.COMPLETED],
};

/**
 * Lets a therapist adopt or update an approved catalog service within platform price guardrails.
 */
export async function upsertTherapistCatalogService(
  therapistUser: Pick<AuthUser, "id" | "role" | "therapistProfileId">,
  input: UpsertTherapistServiceInput,
  ipAddress?: string | null
) {
  if (!therapistUser.therapistProfileId) {
    throw new TherapistDomainError("Therapist profile not found", 404);
  }

  return prisma.$transaction(async (tx) => {
    const service = await tx.service.findFirst({
      where: { id: input.serviceId, isActive: true },
    });

    if (!service) {
      throw new TherapistDomainError("Catalog service not found", 404);
    }

    if (
      input.priceIdr < service.minPriceIdr ||
      input.priceIdr > service.maxPriceIdr
    ) {
      throw new TherapistDomainError(
        `Price must be within Kokuro's guide range (${service.minPriceIdr} - ${service.maxPriceIdr} IDR)`,
        400
      );
    }

    const record = await tx.therapistService.upsert({
      where: {
        therapistId_serviceId: {
          therapistId: therapistUser.therapistProfileId!,
          serviceId: service.id,
        },
      },
      update: {
        priceIdr: input.priceIdr,
        durationMinutes: input.durationMinutes,
        notes: input.notes || null,
        isActive: input.isActive,
      },
      create: {
        therapistId: therapistUser.therapistProfileId!,
        serviceId: service.id,
        priceIdr: input.priceIdr,
        durationMinutes: input.durationMinutes,
        notes: input.notes || null,
        isActive: input.isActive,
      },
      include: {
        service: { select: { id: true, name: true, slug: true } },
      },
    });

    await recordAuditLog(
      {
        actorId: therapistUser.id,
        actorRole: therapistUser.role as UserRole,
        action: "THERAPIST_SERVICE_UPSERTED",
        entityType: "TherapistService",
        entityId: record.id,
        metadata: {
          serviceSlug: service.slug,
          priceIdr: record.priceIdr,
          isActive: record.isActive,
        },
        ipAddress,
      },
      tx
    );

    return record;
  });
}

/**
 * Submits a brand-new beauty service proposal for Super Admin approval.
 */
export async function submitNewServiceProposal(
  therapistUser: Pick<AuthUser, "id" | "role" | "therapistProfileId">,
  input: CreateServiceProposalInput,
  ipAddress?: string | null
) {
  if (!therapistUser.therapistProfileId) {
    throw new TherapistDomainError("Therapist profile not found", 404);
  }

  return prisma.$transaction(async (tx) => {
    if (input.categoryId) {
      const cat = await tx.serviceCategory.findUnique({
        where: { id: input.categoryId },
        select: { id: true },
      });
      if (!cat) {
        throw new TherapistDomainError("Selected category does not exist", 404);
      }
    }

    const proposal = await tx.serviceProposal.create({
      data: {
        therapistId: therapistUser.therapistProfileId!,
        categoryId: input.categoryId ?? null,
        proposedCategoryName: input.categoryId
          ? null
          : (input.proposedCategoryName ?? null),
        name: input.name,
        description: input.description,
        durationMinutes: input.durationMinutes,
        proposedPriceIdr: input.proposedPriceIdr,
        rationale: input.rationale,
        sampleImageUrl: input.sampleImageUrl ?? null,
        status: ServiceProposalStatus.PENDING,
      },
      include: {
        category: { select: { id: true, name: true } },
      },
    });

    await recordAuditLog(
      {
        actorId: therapistUser.id,
        actorRole: therapistUser.role as UserRole,
        action: "SERVICE_PROPOSAL_SUBMITTED",
        entityType: "ServiceProposal",
        entityId: proposal.id,
        metadata: {
          name: proposal.name,
          proposedCategoryName: proposal.proposedCategoryName,
          proposedPriceIdr: proposal.proposedPriceIdr,
        },
        ipAddress,
      },
      tx
    );

    return proposal;
  });
}

/**
 * Advances a home-service booking through the therapist visit lifecycle,
 * enforcing therapist ownership, valid state transitions, and 4-digit arrival PIN safety verification.
 */
export async function advanceTherapistBookingStatus(
  therapistUser: Pick<AuthUser, "id" | "role" | "therapistProfileId">,
  bookingId: string,
  input: AdvanceBookingLifecycleInput,
  ipAddress?: string | null
) {
  if (!therapistUser.therapistProfileId) {
    throw new TherapistDomainError("Therapist profile not found", 404);
  }

  return prisma.$transaction(async (tx) => {
    const booking = await tx.booking.findUnique({
      where: { id: bookingId },
    });

    if (!booking) {
      throw new TherapistDomainError("Booking not found", 404);
    }

    if (booking.therapistId !== therapistUser.therapistProfileId) {
      throw new TherapistDomainError(
        "You are not assigned to this booking",
        403
      );
    }

    const allowedNext = ALLOWED_LIFECYCLE_TRANSITIONS[booking.status] ?? [];
    if (!allowedNext.includes(input.nextStatus as BookingStatus)) {
      throw new TherapistDomainError(
        `Cannot transition booking from ${booking.status} to ${input.nextStatus}`,
        400
      );
    }

    const now = new Date();
    const updateData: {
      status: BookingStatus;
      arrivalVerifiedAt?: Date;
      completedAt?: Date;
      cancelledById?: string;
      cancellationReason?: string;
    } = {
      status: input.nextStatus as BookingStatus,
    };

    if (input.nextStatus === BookingStatus.ARRIVED) {
      if (!input.arrivalPin || input.arrivalPin !== booking.arrivalPin) {
        throw new TherapistDomainError(
          "Invalid 4-digit customer arrival PIN. Verify the PIN directly with the customer at arrival.",
          400
        );
      }
      updateData.arrivalVerifiedAt = now;
    }

    if (input.nextStatus === BookingStatus.COMPLETED) {
      updateData.completedAt = now;
      await tx.therapistProfile.update({
        where: { id: booking.therapistId },
        data: { completedBookingsCount: { increment: 1 } },
      });
    }

    if (input.nextStatus === BookingStatus.CANCELLED) {
      updateData.cancelledById = therapistUser.id;
      updateData.cancellationReason =
        input.note ?? "Cancelled by therapist prior to arrival";
    }

    const updated = await tx.booking.update({
      where: { id: booking.id },
      data: updateData,
    });

    await tx.bookingStatusEvent.create({
      data: {
        bookingId: booking.id,
        fromStatus: booking.status,
        toStatus: updated.status,
        actorId: therapistUser.id,
        note:
          input.note ??
          (updated.status === BookingStatus.ARRIVED
            ? "Therapist arrived and verified 4-digit customer arrival PIN"
            : `Therapist updated status to ${updated.status}`),
      },
    });

    await recordAuditLog(
      {
        actorId: therapistUser.id,
        actorRole: therapistUser.role as UserRole,
        action: "BOOKING_LIFECYCLE_UPDATED",
        entityType: "Booking",
        entityId: booking.id,
        metadata: {
          bookingCode: booking.bookingCode,
          fromStatus: booking.status,
          toStatus: updated.status,
        },
        ipAddress,
      },
      tx
    );

    return updated;
  });
}

/**
 * Creates a therapist payout withdrawal request after transactionally checking
 * available balance from the immutable ledger.
 */
export async function createTherapistPayoutRequest(
  therapistUser: Pick<AuthUser, "id" | "role" | "therapistProfileId">,
  input: CreatePayoutRequestInput,
  ipAddress?: string | null
) {
  if (!therapistUser.therapistProfileId) {
    throw new TherapistDomainError("Therapist profile not found", 404);
  }

  return prisma.$transaction(async (tx) => {
    const wallet = await getTherapistWalletSummary(
      tx,
      therapistUser.therapistProfileId!
    );

    if (input.amountIdr > wallet.availableBalanceIdr) {
      throw new TherapistDomainError(
        `Requested payout (${input.amountIdr} IDR) exceeds available balance (${wallet.availableBalanceIdr} IDR)`,
        400
      );
    }

    const payout = await tx.payoutRequest.create({
      data: {
        therapistId: therapistUser.therapistProfileId!,
        amountIdr: input.amountIdr,
        bankName: input.bankName,
        bankAccountNumber: input.bankAccountNumber,
        bankAccountHolder: input.bankAccountHolder,
        status: PayoutStatus.REQUESTED,
      },
    });

    await recordAuditLog(
      {
        actorId: therapistUser.id,
        actorRole: therapistUser.role as UserRole,
        action: "PAYOUT_REQUESTED",
        entityType: "PayoutRequest",
        entityId: payout.id,
        metadata: {
          amountIdr: payout.amountIdr,
          bankName: payout.bankName,
        },
        ipAddress,
      },
      tx
    );

    return payout;
  });
}
