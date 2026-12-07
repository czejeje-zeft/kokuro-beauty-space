import { Prisma, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export interface AuditLogInput {
  actorId?: string | null;
  actorRole?: UserRole | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ipAddress?: string | null;
}

/**
 * Writes an immutable audit log record. Accepts an optional Prisma transaction client
 * so sensitive actions and their audit records commit atomically.
 */
export async function recordAuditLog(
  input: AuditLogInput,
  client: Prisma.TransactionClient | typeof prisma = prisma
) {
  return client.auditLog.create({
    data: {
      actorId: input.actorId ?? null,
      actorRole: input.actorRole ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      metadata: input.metadata ? JSON.stringify(input.metadata) : null,
      ipAddress: input.ipAddress ?? null,
    },
  });
}
