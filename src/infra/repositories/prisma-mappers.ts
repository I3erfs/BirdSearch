import type {
  Group as PrismaGroup,
  MediaAttachment as PrismaMedia,
  Notification as PrismaNotification,
  Observation as PrismaObservation,
  Report as PrismaReport,
  Suggestion as PrismaSuggestion,
  SuggestionUpvote as PrismaUpvote,
} from "@prisma/client";
import type {
  IdentificationStatus,
  MediaAttachment,
  MediaType,
  ModerationStatus,
  Notification,
  NotificationType,
  Observation,
  ReportRecord,
  ReportTargetType,
  Suggestion,
  SuggestionStatus,
} from "../../domain/types.ts";

export type ObservationWithMedia = PrismaObservation & {
  media: PrismaMedia[];
  group?: PrismaGroup | null;
};

export type SuggestionWithUpvotes = PrismaSuggestion & {
  upvotes: PrismaUpvote[];
};

export function mapMediaToDomain(row: PrismaMedia): MediaAttachment {
  return {
    id: row.id,
    type: row.type as MediaType,
    url: row.url,
    mimeType: row.mimeType,
  };
}

export function mapObservationToDomain(row: ObservationWithMedia): Observation {
  const hasSpecies =
    row.identificationStatus === "NOMEADO" && row.scientificName !== null;

  return {
    id: row.id,
    groupId: row.groupId,
    ...(row.group !== undefined
      ? {
          group: row.group
            ? {
                id: row.group.id,
                name: row.group.name,
                slug: row.group.slug,
              }
            : null,
        }
      : {}),
    authorId: row.authorId,
    location: row.location,
    notes: row.notes,
    observedAt: row.observedAt.toISOString(),
    media: row.media.map(mapMediaToDomain),
    identificationStatus: row.identificationStatus as IdentificationStatus,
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
    moderationStatus: row.moderationStatus as ModerationStatus,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapSuggestionToDomain(row: SuggestionWithUpvotes): Suggestion {
  return {
    id: row.id,
    observationId: row.observationId,
    authorId: row.authorId,
    scientificName: row.scientificName,
    ...(row.commonName ? { commonName: row.commonName } : {}),
    rationale: row.rationale,
    status: row.status as SuggestionStatus,
    upvoterIds: row.upvotes.map((vote) => vote.userId),
    moderationStatus: row.moderationStatus as ModerationStatus,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function mapReportToDomain(row: PrismaReport): ReportRecord {
  return {
    id: row.id,
    targetType: row.targetType as ReportTargetType,
    targetId: row.targetId,
    reporterId: row.reporterId,
    reason: row.reason,
    createdAt: row.createdAt.toISOString(),
  };
}

export function mapNotificationToDomain(row: PrismaNotification): Notification {
  return {
    id: row.id,
    recipientId: row.recipientId,
    type: row.type as NotificationType,
    referenceId: row.referenceId,
    message: row.message,
    readAt: row.readAt ? row.readAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}