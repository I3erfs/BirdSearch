import { DomainError } from "./errors.ts";
import { assertSameTenant } from "./observation.ts";
import type {
  ActorContext,
  ModerationOutcome,
  ModerationStatus,
  ReportRecord,
  ReportTargetType,
} from "./types.ts";

export const DEFAULT_REPORT_THRESHOLD = 3;

export interface ReportableTarget {
  readonly id: string;
  readonly tenantId: string;
  readonly authorId: string;
  readonly moderationStatus: ModerationStatus;
}

export interface CreateReportInput {
  readonly id: string;
  readonly targetType: ReportTargetType;
  readonly target: ReportableTarget;
  readonly actor: ActorContext;
  readonly reason: string;
  readonly existingReports: readonly ReportRecord[];
  readonly now: string;
}

export type ModeratorDecision = "RESTAURAR" | "REMOVER";

export function createReport(input: CreateReportInput): ReportRecord {
  assertSameTenant(input.actor.tenantId, input.target.tenantId);

  if (input.target.moderationStatus !== "ATIVO") {
    throw new DomainError(
      "TARGET_NOT_ACTIVE",
      "Não é possível denunciar um conteúdo que já está oculto ou removido."
    );
  }

  if (input.actor.userId === input.target.authorId) {
    throw new DomainError(
      "SELF_REPORT_FORBIDDEN",
      "O autor não pode denunciar o próprio conteúdo."
    );
  }

  const trimmedReason = input.reason.trim();
  if (!trimmedReason) {
    throw new DomainError(
      "INVALID_REPORT_REASON",
      "Informe o motivo da denúncia."
    );
  }

  const alreadyReported = input.existingReports.some(
    (report) =>
      report.targetType === input.targetType &&
      report.targetId === input.target.id &&
      report.reporterId === input.actor.userId
  );

  if (alreadyReported) {
    throw new DomainError(
      "DUPLICATE_REPORT",
      "Este usuário já denunciou este conteúdo."
    );
  }

  return {
    id: input.id,
    tenantId: input.target.tenantId,
    targetType: input.targetType,
    targetId: input.target.id,
    reporterId: input.actor.userId,
    reason: trimmedReason,
    createdAt: input.now,
  };
}

export function evaluateModerationStatus(
  currentStatus: ModerationStatus,
  uniqueReportsCount: number,
  threshold: number = DEFAULT_REPORT_THRESHOLD
): ModerationOutcome {
  if (currentStatus === "ATIVO" && uniqueReportsCount >= threshold) {
    return {
      moderationStatus: "OCULTO_POR_DENUNCIA",
      reportsCount: uniqueReportsCount,
      autoHidden: true,
    };
  }

  return {
    moderationStatus: currentStatus,
    reportsCount: uniqueReportsCount,
    autoHidden: false,
  };
}

export function resolveModerationReview(
  currentStatus: ModerationStatus,
  decision: ModeratorDecision
): ModerationStatus {
  if (decision === "RESTAURAR") {
    if (currentStatus !== "OCULTO_POR_DENUNCIA") {
      throw new DomainError(
        "INVALID_MODERATION_ACTION",
        "Apenas conteúdos ocultos por denúncia podem ser restaurados."
      );
    }
    return "ATIVO";
  }

  if (currentStatus === "REMOVIDO") {
    throw new DomainError(
      "INVALID_MODERATION_ACTION",
      "Este conteúdo já foi removido definitivamente."
    );
  }

  return "REMOVIDO";
}