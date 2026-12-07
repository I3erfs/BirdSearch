import { DomainError } from "./errors.ts";
import { assertSameTenant } from "./observation.ts";
import type { ActorContext, Observation, Suggestion } from "./types.ts";

export interface CreateSuggestionInput {
  readonly id: string;
  readonly observation: Observation;
  readonly actor: ActorContext;
  readonly scientificName: string;
  readonly commonName?: string;
  readonly rationale: string;
  readonly now: string;
}

function assertSuggestionActive(suggestion: Suggestion): void {
  if (suggestion.moderationStatus !== "ATIVO") {
    throw new DomainError(
      "SUGGESTION_NOT_ACTIVE",
      "A sugestão não está ativa para esta operação."
    );
  }
}

export function createSuggestion(input: CreateSuggestionInput): Suggestion {
  assertSameTenant(input.actor.tenantId, input.observation.tenantId);

  if (input.observation.moderationStatus !== "ATIVO") {
    throw new DomainError(
      "OBSERVATION_NOT_ACTIVE",
      "Não é possível sugerir identificação em uma observação oculta ou removida."
    );
  }

  const scientificName = input.scientificName.trim();
  if (!scientificName) {
    throw new DomainError(
      "INVALID_SPECIES",
      "O nome científico da espécie sugerida é obrigatório."
    );
  }

  const rationale = input.rationale.trim();
  if (!rationale) {
    throw new DomainError(
      "INVALID_RATIONALE",
      "Informe uma justificativa visual ou sonora para a sugestão."
    );
  }

  const commonName = input.commonName?.trim();

  return {
    id: input.id,
    observationId: input.observation.id,
    tenantId: input.observation.tenantId,
    authorId: input.actor.userId,
    scientificName,
    ...(commonName ? { commonName } : {}),
    rationale,
    status: "PENDENTE",
    upvoterIds: [],
    moderationStatus: "ATIVO",
    createdAt: input.now,
    updatedAt: input.now,
  };
}

export function upvoteSuggestion(
  suggestion: Suggestion,
  actor: ActorContext,
  now: string
): Suggestion {
  assertSameTenant(actor.tenantId, suggestion.tenantId);
  assertSuggestionActive(suggestion);

  if (actor.userId === suggestion.authorId) {
    throw new DomainError(
      "SELF_VOTE_FORBIDDEN",
      "O autor da sugestão não pode votar na própria proposta."
    );
  }

  if (suggestion.upvoterIds.includes(actor.userId)) {
    throw new DomainError(
      "DUPLICATE_VOTE",
      "Este usuário já registrou upvote nesta sugestão."
    );
  }

  return {
    ...suggestion,
    upvoterIds: [...suggestion.upvoterIds, actor.userId],
    updatedAt: now,
  };
}

export function removeUpvoteFromSuggestion(
  suggestion: Suggestion,
  actor: ActorContext,
  now: string
): Suggestion {
  assertSameTenant(actor.tenantId, suggestion.tenantId);
  assertSuggestionActive(suggestion);

  if (!suggestion.upvoterIds.includes(actor.userId)) {
    throw new DomainError(
      "VOTE_NOT_FOUND",
      "Nenhum upvote deste usuário foi encontrado nesta sugestão."
    );
  }

  return {
    ...suggestion,
    upvoterIds: suggestion.upvoterIds.filter((id) => id !== actor.userId),
    updatedAt: now,
  };
}

export function markSuggestionAccepted(
  suggestion: Suggestion,
  now: string
): Suggestion {
  assertSuggestionActive(suggestion);

  return {
    ...suggestion,
    status: "ACEITA",
    updatedAt: now,
  };
}

export function resetSuggestionToPending(
  suggestion: Suggestion,
  now: string
): Suggestion {
  if (suggestion.status !== "ACEITA") {
    throw new DomainError(
      "INVALID_STATE_TRANSITION",
      "Apenas sugestões com status ACEITA podem retornar para PENDENTE."
    );
  }

  return {
    ...suggestion,
    status: "PENDENTE",
    updatedAt: now,
  };
}

export function getUpvoteCount(suggestion: Suggestion): number {
  return suggestion.upvoterIds.length;
}

export function rankSuggestionsByConsensus(
  suggestions: readonly Suggestion[]
): Suggestion[] {
  return suggestions
    .filter((item) => item.moderationStatus === "ATIVO")
    .sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === "ACEITA" ? -1 : 1;
      }

      const voteDiff = b.upvoterIds.length - a.upvoterIds.length;
      if (voteDiff !== 0) {
        return voteDiff;
      }

      return a.createdAt.localeCompare(b.createdAt);
    });
}