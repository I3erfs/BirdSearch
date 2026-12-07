import { DomainError } from "./errors.ts";
import { assertSameTenant } from "./observation.ts";
import type {
  ActorContext,
  Notification,
  Observation,
  ReportTargetType,
  Suggestion,
} from "./types.ts";

export interface NotifySuggestionCreatedInput {
  readonly id: string;
  readonly observation: Observation;
  readonly suggestion: Suggestion;
  readonly now: string;
}

export interface NotifySuggestionAcceptedInput {
  readonly id: string;
  readonly observation: Observation;
  readonly suggestion: Suggestion;
  readonly now: string;
}

export interface NotifyContentAutoHiddenInput {
  readonly id: string;
  readonly tenantId: string;
  readonly recipientId: string;
  readonly targetType: ReportTargetType;
  readonly targetId: string;
  readonly now: string;
}

export function notifySuggestionCreated(
  input: NotifySuggestionCreatedInput
): Notification | null {
  assertSameTenant(input.observation.tenantId, input.suggestion.tenantId);

  if (input.observation.authorId === input.suggestion.authorId) {
    return null;
  }

  return {
    id: input.id,
    tenantId: input.observation.tenantId,
    recipientId: input.observation.authorId,
    type: "NOVA_SUGESTAO",
    referenceId: input.suggestion.id,
    message: `Nova sugestão de identificação (${input.suggestion.scientificName}) na sua observação.`,
    readAt: null,
    createdAt: input.now,
  };
}

export function notifySuggestionAccepted(
  input: NotifySuggestionAcceptedInput
): Notification | null {
  assertSameTenant(input.observation.tenantId, input.suggestion.tenantId);

  if (input.observation.authorId === input.suggestion.authorId) {
    return null;
  }

  return {
    id: input.id,
    tenantId: input.observation.tenantId,
    recipientId: input.suggestion.authorId,
    type: "SUGESTAO_ACEITA",
    referenceId: input.observation.id,
    message: `Sua sugestão (${input.suggestion.scientificName}) foi aceita pelo autor da observação.`,
    readAt: null,
    createdAt: input.now,
  };
}

export function notifyContentAutoHidden(
  input: NotifyContentAutoHiddenInput
): Notification {
  const label =
    input.targetType === "OBSERVATION" ? "observação" : "sugestão";

  return {
    id: input.id,
    tenantId: input.tenantId,
    recipientId: input.recipientId,
    type: "CONTEUDO_OCULTO",
    referenceId: input.targetId,
    message: `Sua ${label} foi ocultada automaticamente após atingir o limite de denúncias e aguarda revisão.`,
    readAt: null,
    createdAt: input.now,
  };
}

export function markNotificationAsRead(
  notification: Notification,
  actor: ActorContext,
  now: string
): Notification {
  assertSameTenant(actor.tenantId, notification.tenantId);

  if (actor.userId !== notification.recipientId) {
    throw new DomainError(
      "FORBIDDEN_RECIPIENT_ONLY",
      "Apenas o destinatário pode marcar esta notificação como lida."
    );
  }

  if (notification.readAt !== null) {
    return notification;
  }

  return {
    ...notification,
    readAt: now,
  };
}