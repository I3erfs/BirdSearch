import { DomainError } from "./errors.ts";
import type {
  ActorContext,
  MediaAttachment,
  Observation,
  SpeciesIdentification,
  SuggestionReference,
} from "./types.ts";

export interface CreateObservationInput {
  readonly id: string;
  readonly tenantId: string;
  readonly authorId: string;
  readonly location: string;
  readonly notes?: string;
  readonly observedAt: string;
  readonly media: readonly MediaAttachment[];
  readonly initialSpecies?: {
    readonly scientificName: string;
    readonly commonName?: string;
  };
  readonly now: string;
}

export interface ManualSpeciesInput {
  readonly scientificName: string;
  readonly commonName?: string;
}

const ALLOWED_MIME_PREFIXES: Record<MediaAttachment["type"], string> = {
  FOTO: "image/",
  AUDIO: "audio/",
};

export function assertSameTenant(actorTenantId: string, resourceTenantId: string): void {
  if (actorTenantId !== resourceTenantId) {
    throw new DomainError(
      "TENANT_MISMATCH",
      "Acesso negado: recurso pertence a outro tenant."
    );
  }
}

function assertAuthorAndActive(observation: Observation, actor: ActorContext): void {
  assertSameTenant(actor.tenantId, observation.tenantId);

  if (observation.moderationStatus !== "ATIVO") {
    throw new DomainError(
      "OBSERVATION_NOT_ACTIVE",
      "A observação não está ativa para alterações de identificação."
    );
  }

  if (actor.userId !== observation.authorId) {
    throw new DomainError(
      "FORBIDDEN_AUTHOR_ONLY",
      "Apenas o autor da observação pode alterar a identificação oficial."
    );
  }
}

function normalizeSpecies(
  scientificName: string,
  commonName?: string
): { scientificName: string; commonName?: string } {
  const trimmedScientific = scientificName.trim();
  if (!trimmedScientific) {
    throw new DomainError(
      "INVALID_SPECIES",
      "O nome científico da espécie é obrigatório."
    );
  }

  const trimmedCommon = commonName?.trim();
  return {
    scientificName: trimmedScientific,
    ...(trimmedCommon ? { commonName: trimmedCommon } : {}),
  };
}

function validateMedia(media: readonly MediaAttachment[]): void {
  if (media.length === 0) {
    throw new DomainError(
      "INVALID_MEDIA",
      "Toda observação precisa ter ao menos uma foto ou áudio."
    );
  }

  for (const item of media) {
    const expectedPrefix = ALLOWED_MIME_PREFIXES[item.type];
    if (!item.url.trim() || !item.mimeType.startsWith(expectedPrefix)) {
      throw new DomainError(
        "INVALID_MEDIA",
        `Mídia inválida (${item.id}): esperado tipo ${expectedPrefix}*.`
      );
    }
  }
}

export function createObservation(input: CreateObservationInput): Observation {
  if (!input.tenantId.trim() || !input.authorId.trim() || !input.location.trim()) {
    throw new DomainError(
      "INVALID_STATE_TRANSITION",
      "Tenant, autor e localização são obrigatórios para criar uma observação."
    );
  }

  validateMedia(input.media);

  let species: SpeciesIdentification | null = null;
  if (input.initialSpecies) {
    const normalized = normalizeSpecies(
      input.initialSpecies.scientificName,
      input.initialSpecies.commonName
    );
    species = {
      ...normalized,
      source: "AUTOR_MANUAL",
      identifiedAt: input.now,
    };
  }

  return {
    id: input.id,
    tenantId: input.tenantId,
    authorId: input.authorId,
    location: input.location.trim(),
    notes: (input.notes ?? "").trim(),
    observedAt: input.observedAt,
    media: [...input.media],
    identificationStatus: species ? "NOMEADO" : "DESCONHECIDO",
    species,
    moderationStatus: "ATIVO",
    createdAt: input.now,
    updatedAt: input.now,
  };
}

export function nameObservationManually(
  observation: Observation,
  actor: ActorContext,
  speciesInput: ManualSpeciesInput,
  now: string
): Observation {
  assertAuthorAndActive(observation, actor);

  const normalized = normalizeSpecies(
    speciesInput.scientificName,
    speciesInput.commonName
  );

  return {
    ...observation,
    identificationStatus: "NOMEADO",
    species: {
      ...normalized,
      source: "AUTOR_MANUAL",
      identifiedAt: now,
    },
    updatedAt: now,
  };
}

export function acceptSuggestionOnObservation(
  observation: Observation,
  actor: ActorContext,
  suggestion: SuggestionReference,
  now: string
): Observation {
  assertAuthorAndActive(observation, actor);
  assertSameTenant(observation.tenantId, suggestion.tenantId);

  if (suggestion.observationId !== observation.id) {
    throw new DomainError(
      "SUGGESTION_MISMATCH",
      "A sugestão informada não pertence a esta observação."
    );
  }

  if (suggestion.moderationStatus !== "ATIVO") {
    throw new DomainError(
      "SUGGESTION_MISMATCH",
      "Não é possível aceitar uma sugestão oculta ou removida."
    );
  }

  const normalized = normalizeSpecies(
    suggestion.scientificName,
    suggestion.commonName
  );

  return {
    ...observation,
    identificationStatus: "NOMEADO",
    species: {
      ...normalized,
      source: "SUGESTAO_ACEITA",
      acceptedSuggestionId: suggestion.id,
      identifiedAt: now,
    },
    updatedAt: now,
  };
}

export function reopenObservationIdentification(
  observation: Observation,
  actor: ActorContext,
  now: string
): Observation {
  assertAuthorAndActive(observation, actor);

  if (observation.identificationStatus !== "NOMEADO") {
    throw new DomainError(
      "INVALID_STATE_TRANSITION",
      "Apenas observações com status NOMEADO podem ser reabertas para DESCONHECIDO."
    );
  }

  return {
    ...observation,
    identificationStatus: "DESCONHECIDO",
    species: null,
    updatedAt: now,
  };
}