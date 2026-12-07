import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import {
  createReport,
  evaluateModerationStatus,
} from "../../domain/moderation.ts";
import {
  markNotificationAsRead,
  notifyContentAutoHidden,
  notifySuggestionCreated,
} from "../../domain/notification.ts";
import {
  createSuggestion,
  removeUpvoteFromSuggestion,
  upvoteSuggestion,
} from "../../domain/suggestion.ts";
import type {
  ActorContext,
  ModerationOutcome,
  Notification,
  ReportTargetType,
  Suggestion,
} from "../../domain/types.ts";
import {
  mapNotificationToDomain,
  mapObservationToDomain,
  mapReportToDomain,
  mapSuggestionToDomain,
} from "../../infra/repositories/prisma-mappers.ts";
import { ApplicationError } from "../errors.ts";

export interface SubmitSuggestionCommand {
  readonly observationId: string;
  readonly actor: ActorContext;
  readonly scientificName: string;
  readonly commonName?: string;
  readonly rationale: string;
}

export class CollaborationService {
  private readonly prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async submitSuggestion(
    command: SubmitSuggestionCommand
  ): Promise<Suggestion> {
    const obsRow = await this.prisma.observation.findUnique({
      where: { id: command.observationId },
      include: { media: true },
    });

    if (!obsRow) {
      throw new ApplicationError("NOT_FOUND", "Observação não encontrada.");
    }

    const now = new Date().toISOString();
    const observation = mapObservationToDomain(obsRow);
    const suggestion = createSuggestion({
      id: randomUUID(),
      observation,
      actor: command.actor,
      scientificName: command.scientificName,
      ...(command.commonName ? { commonName: command.commonName } : {}),
      rationale: command.rationale,
      now,
    });

    const notification = notifySuggestionCreated({
      id: randomUUID(),
      observation,
      suggestion,
      now,
    });

    const saved = await this.prisma.$transaction(async (tx) => {
      const createdSug = await tx.suggestion.create({
        data: {
          id: suggestion.id,
          observationId: suggestion.observationId,
          tenantId: suggestion.tenantId,
          authorId: suggestion.authorId,
          scientificName: suggestion.scientificName,
          commonName: suggestion.commonName ?? null,
          rationale: suggestion.rationale,
          status: suggestion.status,
          moderationStatus: suggestion.moderationStatus,
          createdAt: new Date(suggestion.createdAt),
          updatedAt: new Date(suggestion.updatedAt),
        },
        include: { upvotes: true },
      });

      if (notification) {
        await tx.notification.create({
          data: {
            id: notification.id,
            tenantId: notification.tenantId,
            recipientId: notification.recipientId,
            type: notification.type,
            referenceId: notification.referenceId,
            message: notification.message,
            readAt: null,
            createdAt: new Date(notification.createdAt),
          },
        });
      }

      return createdSug;
    });

    return mapSuggestionToDomain(saved);
  }

  async addUpvote(
    suggestionId: string,
    actor: ActorContext
  ): Promise<Suggestion> {
    const sugRow = await this.prisma.suggestion.findUnique({
      where: { id: suggestionId },
      include: { upvotes: true },
    });

    if (!sugRow) {
      throw new ApplicationError("NOT_FOUND", "Sugestão não encontrada.");
    }

    const now = new Date().toISOString();
    const current = mapSuggestionToDomain(sugRow);
    const updated = upvoteSuggestion(current, actor, now);

    await this.prisma.$transaction([
      this.prisma.suggestionUpvote.create({
        data: {
          id: randomUUID(),
          suggestionId: updated.id,
          userId: actor.userId,
          createdAt: new Date(now),
        },
      }),
      this.prisma.suggestion.update({
        where: { id: updated.id },
        data: { updatedAt: new Date(now) },
      }),
    ]);

    return updated;
  }

  async removeUpvote(
    suggestionId: string,
    actor: ActorContext
  ): Promise<Suggestion> {
    const sugRow = await this.prisma.suggestion.findUnique({
      where: { id: suggestionId },
      include: { upvotes: true },
    });

    if (!sugRow) {
      throw new ApplicationError("NOT_FOUND", "Sugestão não encontrada.");
    }

    const now = new Date().toISOString();
    const current = mapSuggestionToDomain(sugRow);
    const updated = removeUpvoteFromSuggestion(current, actor, now);

    await this.prisma.$transaction([
      this.prisma.suggestionUpvote.delete({
        where: {
          suggestionId_userId: {
            suggestionId: updated.id,
            userId: actor.userId,
          },
        },
      }),
      this.prisma.suggestion.update({
        where: { id: updated.id },
        data: { updatedAt: new Date(now) },
      }),
    ]);

    return updated;
  }

  async reportContent(
    targetType: ReportTargetType,
    targetId: string,
    actor: ActorContext,
    reason: string
  ): Promise<ModerationOutcome> {
    const targetRow =
      targetType === "OBSERVATION"
        ? await this.prisma.observation.findUnique({ where: { id: targetId } })
        : await this.prisma.suggestion.findUnique({ where: { id: targetId } });

    if (!targetRow) {
      throw new ApplicationError(
        "NOT_FOUND",
        "Conteúdo denunciado não encontrado."
      );
    }

    const existingRows = await this.prisma.report.findMany({
      where: { targetType, targetId },
    });

    const now = new Date().toISOString();
    const newReport = createReport({
      id: randomUUID(),
      targetType,
      target: {
        id: targetRow.id,
        tenantId: targetRow.tenantId,
        authorId: targetRow.authorId,
        moderationStatus: targetRow.moderationStatus,
      },
      actor,
      reason,
      existingReports: existingRows.map(mapReportToDomain),
      now,
    });

    const totalReports = existingRows.length + 1;
    const outcome = evaluateModerationStatus(
      targetRow.moderationStatus,
      totalReports
    );

    await this.prisma.$transaction(async (tx) => {
      await tx.report.create({
        data: {
          id: newReport.id,
          tenantId: newReport.tenantId,
          targetType: newReport.targetType,
          targetId: newReport.targetId,
          reporterId: newReport.reporterId,
          reason: newReport.reason,
          createdAt: new Date(newReport.createdAt),
        },
      });

      if (outcome.autoHidden) {
        if (targetType === "OBSERVATION") {
          await tx.observation.update({
            where: { id: targetId },
            data: { moderationStatus: outcome.moderationStatus },
          });
        } else {
          await tx.suggestion.update({
            where: { id: targetId },
            data: { moderationStatus: outcome.moderationStatus },
          });
        }

        const notification = notifyContentAutoHidden({
          id: randomUUID(),
          tenantId: targetRow.tenantId,
          recipientId: targetRow.authorId,
          targetType,
          targetId,
          now,
        });

        await tx.notification.create({
          data: {
            id: notification.id,
            tenantId: notification.tenantId,
            recipientId: notification.recipientId,
            type: notification.type,
            referenceId: notification.referenceId,
            message: notification.message,
            readAt: null,
            createdAt: new Date(notification.createdAt),
          },
        });
      }
    });

    return outcome;
  }

  async listNotifications(actor: ActorContext): Promise<Notification[]> {
    const rows = await this.prisma.notification.findMany({
      where: {
        tenantId: actor.tenantId,
        recipientId: actor.userId,
      },
      orderBy: { createdAt: "desc" },
    });

    return rows.map(mapNotificationToDomain);
  }

  async markAsRead(
    notificationId: string,
    actor: ActorContext
  ): Promise<Notification> {
    const row = await this.prisma.notification.findUnique({
      where: { id: notificationId },
    });

    if (!row) {
      throw new ApplicationError("NOT_FOUND", "Notificação não encontrada.");
    }

    const now = new Date().toISOString();
    const updated = markNotificationAsRead(
      mapNotificationToDomain(row),
      actor,
      now
    );

    const saved = await this.prisma.notification.update({
      where: { id: updated.id },
      data: { readAt: updated.readAt ? new Date(updated.readAt) : null },
    });

    return mapNotificationToDomain(saved);
  }
}