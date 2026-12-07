import { DomainError } from "./errors.ts";
import { isContentVisible } from "./observation.ts";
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

export function createSuggestion(input: CreateSuggestionInput): Suggestion {
  if (!isContentVisible(input.observation.moderationStatus)) {
    throw new DomainError(
      "OBSERVATION_NOT_ACTIVE",
      "Não é possível sugerir espécies em uma observação oculta."
    );
  }

  const scientificName = input.scientificName.trim();
  if (!scientificName) {
    throw new DomainError(
      "INVALID_SPECIES",
      "Informe o nome científico da espécie sugerida."
    );
  }

  const rationale = input.rationale.trim();
  if (!rationale) {
    throw new DomainError(
      "INVALID_RATIONALE",
      "Informe uma justificativa para a sugestão."
    );
  }

  const commonName = input.commonName?.trim();
  return {
    id: input.id,
    observationId: input.observation.id,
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
  if (!isContentVisible(suggestion.moderationStatus)) {
    throw new DomainError(
      "SUGGESTION_NOT_ACTIVE",
      "Sugestão indisponível por moderação."
    );
  }
  if (suggestion.authorId === actor.userId) {
    throw new DomainError(
      "SELF_VOTE_FORBIDDEN",
      "Você não pode votar na própria sugestão."
    );
  }
  if (suggestion.upvoterIds.includes(actor.userId)) {
    throw new DomainError(
      "DUPLICATE_VOTE",
      "Você já votou nesta sugestão."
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
  if (!suggestion.upvoterIds.includes(actor.userId)) {
    throw new DomainError(
      "VOTE_NOT_FOUND",
      "Você ainda não votou nesta sugestão."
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
  return {
    ...suggestion,
    status: "PENDENTE",
    updatedAt: now,
  };
}

export function rankSuggestionsByConsensus(
  suggestions: readonly Suggestion[]
): Suggestion[] {
  return suggestions
    .filter((s) => isContentVisible(s.moderationStatus))
    .slice()
    .sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === "ACEITA" ? -1 : 1;
      }
      if (b.upvoterIds.length !== a.upvoterIds.length) {
        return b.upvoterIds.length - a.upvoterIds.length;
      }
      return a.createdAt.localeCompare(b.createdAt);
    });
}