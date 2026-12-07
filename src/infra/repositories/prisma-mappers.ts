import type {
  MediaAttachment as PrismaMedia,
  Notification as PrismaNotification,
  Observation as PrismaObservation,
  Report as PrismaReport,
  Suggestion as PrismaSuggestion,
  SuggestionUpvote as PrismaUpvote,
} from "@prisma/client";
import type {
  MediaAttachment,
  Notification,
  Observation,
  ReportRecord,
  Suggestion,
} from "../../domain/types.ts";

export type ObservationWithMedia = PrismaObservation & {
  media: PrismaMedia[];
};

export type SuggestionWithUpvotes = PrismaSuggestion & {
  upvotes: PrismaUpvote[];
};

export function mapMediaToDomain(row: PrismaMedia): MediaAttachment {
  return {
    id: row.id,
    type: row.type,
    url: row.url,
    mimeType: row.mimeType,
  };
}

export function mapObservationToDomain(row: ObservationWithMedia): Observation {
  const hasSpecies =
    row.identificationStatus === "NOMEADO" && row.scientificName !== null;

  return {
    id: row.id,
    tenantId: row.tenantId,
    authorId: row.authorId,
    location: row.location,
    notes: row.notes,
    observedAt: row.observedAt.toISOString(),
    media: row.media.map(mapMediaToDomain),
    identificationStatus: row.identificationStatus,
    species: hasSpecies
      ? {
          scientificName: row.scientificName!,
          ...(row.commonName ? { commonName: row.commonName } : {}),
          source:
            row.identificationSource === "SUGESTAO_ACEITA"
              ? "SUGESTAO_ACEITA"
              : "AUTOR_MANUAL",
          ...(row.acceptedSuggestionId
            ? { acceptedSuggestionId: row.acceptedSuggestionId }
            : {}),
          identifiedAt: (row.identifiedAt ?? row.updatedAt).toISOString(),
        }
      : null,
    moderationStatus: row.moderationStatus,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapSuggestionToDomain(row: SuggestionWithUpvotes): Suggestion {
  return {
    id: row.id,
    observationId: row.observationId,
    tenantId: row.tenantId,
    authorId: row.authorId,
    scientificName: row.scientificName,
    ...(row.commonName ? { commonName: row.commonName } : {}),
    rationale: row.rationale,
    status: row.status,
    upvoterIds: row.upvotes.map((vote) => vote.userId),
    moderationStatus: row.moderationStatus,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapReportToDomain(row: PrismaReport): ReportRecord {
  return {
    id: row.id,
    tenantId: row.tenantId,
    targetType: row.targetType,
    targetId: row.targetId,
    reporterId: row.reporterId,
    reason: row.reason,
    createdAt: row.createdAt.toISOString(),
  };
}

export function mapNotificationToDomain(row: PrismaNotification): Notification {
  return {
    id: row.id,
    tenantId: row.tenantId,
    recipientId: row.recipientId,
    type: row.type,
    referenceId: row.referenceId,
    message: row.message,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}