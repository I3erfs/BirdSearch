import { DomainError } from "./errors.ts";
import { isContentVisible } from "./observation.ts";
import type {
  ActorContext,
  ModerationOutcome,
  ModerationStatus,
  ReportRecord,
  ReportTargetType,
} from "./types.ts";

export const AUTO_HIDE_REPORT_THRESHOLD = 3;

export interface ReportableTarget {
  readonly id: string;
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

export function createReport(input: CreateReportInput): ReportRecord {
  if (!isContentVisible(input.target.moderationStatus)) {
    throw new DomainError(
      "TARGET_NOT_ACTIVE",
      "Este conteúdo já foi ocultado ou removido."
    );
  }
  if (input.target.authorId === input.actor.userId) {
    throw new DomainError(
      "SELF_REPORT_FORBIDDEN",
      "Você não pode denunciar o próprio conteúdo."
    );
  }
  if (
    input.existingReports.some((r) => r.reporterId === input.actor.userId)
  ) {
    throw new DomainError(
      "DUPLICATE_REPORT",
      "Você já denunciou este conteúdo."
    );
  }

  const reason = input.reason.trim();
  if (!reason) {
    throw new DomainError(
      "INVALID_REPORT_REASON",
      "Informe o motivo da denúncia."
    );
  }

  return {
    id: input.id,
    targetType: input.targetType,
    targetId: input.target.id,
    reporterId: input.actor.userId,
    reason,
    createdAt: input.now,
  };
}

export function evaluateModerationStatus(
  currentStatus: ModerationStatus,
  totalUniqueReports: number
): ModerationOutcome {
  if (
    currentStatus === "ATIVO" &&
    totalUniqueReports >= AUTO_HIDE_REPORT_THRESHOLD
  ) {
    return {
      moderationStatus: "OCULTO_POR_DENUNCIA",
      reportCount: totalUniqueReports,
      autoHidden: true,
    };
  }

  return {
    moderationStatus: currentStatus,
    reportCount: totalUniqueReports,
    autoHidden: false,
  };
}

export function applyModeratorDecision(
  currentStatus: ModerationStatus,
  action: "RESTAURAR" | "REMOVER"
): ModerationStatus {
  if (currentStatus !== "OCULTO_POR_DENUNCIA") {
    throw new DomainError(
      "INVALID_MODERATION_ACTION",
      "Apenas conteúdos ocultos por denúncia podem ser revisados."
    );
  }

  return action === "RESTAURAR" ? "RESTAURADO" : "REMOVIDO";
}