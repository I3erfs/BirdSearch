import { DomainError } from "./errors.ts";
import type {
  ActorContext,
  Notification,
  Observation,
  ReportTargetType,
  Suggestion,
} from "./types.ts";

export function notifySuggestionCreated(params: {
  id: string;
  observation: Observation;
  suggestion: Suggestion;
  now: string;
}): Notification | null {
  if (params.observation.authorId === params.suggestion.authorId) {
    return null;
  }

  return {
    id: params.id,
    recipientId: params.observation.authorId,
    type: "NOVA_SUGESTAO",
    referenceId: params.observation.id,
    message: `Nova sugestão de espécie (${params.suggestion.scientificName}) recebida na sua observação em ${params.observation.location}.`,
    readAt: null,
    createdAt: params.now,
  };
}

export function notifySuggestionAccepted(params: {
  id: string;
  observation: Observation;
  suggestion: Suggestion;
  now: string;
}): Notification | null {
  if (params.observation.authorId === params.suggestion.authorId) {
    return null;
  }

  return {
    id: params.id,
    recipientId: params.suggestion.authorId,
    type: "SUGESTAO_ACEITA",
    referenceId: params.observation.id,
    message: `Sua sugestão (${params.suggestion.scientificName}) foi aceita como identificação oficial!`,
    readAt: null,
    createdAt: params.now,
  };
}

export function notifyContentAutoHidden(params: {
  id: string;
  recipientId: string;
  targetType: ReportTargetType;
  targetId: string;
  now: string;
}): Notification {
  const label =
    params.targetType === "OBSERVATION" ? "Sua observação" : "Sua sugestão";

  return {
    id: params.id,
    recipientId: params.recipientId,
    type: "CONTEUDO_OCULTO",
    referenceId: params.targetId,
    message: `${label} foi ocultada automaticamente após receber múltiplas denúncias e aguarda revisão.`,
    readAt: null,
    createdAt: params.now,
  };
}

export function markNotificationAsRead(
  notification: Notification,
  actor: ActorContext,
  now: string
): Notification {
  if (notification.recipientId !== actor.userId) {
    throw new DomainError(
      "FORBIDDEN_RECIPIENT_ONLY",
      "Apenas o destinatário pode marcar a notificação como lida."
    );
  }

  return {
    ...notification,
    readAt: notification.readAt ?? now,
  };
}