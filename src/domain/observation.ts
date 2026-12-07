import { DomainError } from "./errors.ts";
import type {
  ActorContext,
  MediaAttachment,
  ModerationStatus,
  Observation,
  SpeciesIdentification,
  Suggestion,
} from "./types.ts";

const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_AUDIO_MIMES = new Set([
  "audio/mpeg",
  "audio/mp3",
  "audio/ogg",
  "audio/wav",
  "audio/webm",
  "audio/mp4",
]);

export function isContentVisible(status: ModerationStatus): boolean {
  return status === "ATIVO" || status === "RESTAURADO";
}

function validateMedia(media: readonly MediaAttachment[]): void {
  if (media.length === 0) {
    throw new DomainError(
      "INVALID_MEDIA",
      "A observação precisa ter ao menos uma foto ou áudio."
    );
  }

  for (const item of media) {
    if (!item.url.trim()) {
      throw new DomainError("INVALID_MEDIA", "URL da mídia inválida.");
    }
    if (item.type === "FOTO" && !ALLOWED_IMAGE_MIMES.has(item.mimeType)) {
      throw new DomainError(
        "INVALID_MEDIA",
        `Formato de imagem não suportado: ${item.mimeType}`
      );
    }
    if (item.type === "AUDIO" && !ALLOWED_AUDIO_MIMES.has(item.mimeType)) {
      throw new DomainError(
        "INVALID_MEDIA",
        `Formato de áudio não suportado: ${item.mimeType}`
      );
    }
  }
}

function buildSpecies(
  input: { scientificName: string; commonName?: string },
  source: "AUTOR_MANUAL" | "SUGESTAO_ACEITA",
  identifiedAt: string,
  acceptedSuggestionId?: string
): SpeciesIdentification {
  const scientificName = input.scientificName.trim();
  if (!scientificName) {
    throw new DomainError(
      "INVALID_SPECIES",
      "O nome científico da espécie é obrigatório."
    );
  }

  const commonName = input.commonName?.trim();
  return {
    scientificName,
    ...(commonName ? { commonName } : {}),
    source,
    ...(acceptedSuggestionId ? { acceptedSuggestionId } : {}),
    identifiedAt,
  };
}

export interface CreateObservationInput {
  readonly id: string;
  readonly groupId?: string | null;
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

export function createObservation(input: CreateObservationInput): Observation {
  validateMedia(input.media);

  const location = input.location.trim();
  if (!location) {
    throw new DomainError(
      "INVALID_MEDIA",
      "O local do avistamento é obrigatório."
    );
  }

  const species = input.initialSpecies
    ? buildSpecies(input.initialSpecies, "AUTOR_MANUAL", input.now)
    : null;

  return {
    id: input.id,
    groupId: input.groupId ?? null,
    authorId: input.authorId,
    location,
    notes: input.notes?.trim() ?? "",
    observedAt: input.observedAt,
    media: [...input.media],
    identificationStatus: species ? "NOMEADO" : "DESCONHECIDO",
    species,
    moderationStatus: "ATIVO",
    createdAt: input.now,
    updatedAt: input.now,
  };
}

function assertAuthorCanModify(
  observation: Observation,
  actor: ActorContext
): void {
  if (observation.authorId !== actor.userId) {
    throw new DomainError(
      "FORBIDDEN_AUTHOR_ONLY",
      "Apenas o autor da observação pode alterar a identificação."
    );
  }
  if (!isContentVisible(observation.moderationStatus)) {
    throw new DomainError(
      "OBSERVATION_NOT_ACTIVE",
      "Observação indisponível por moderação."
    );
  }
}

export function nameObservationManually(
  observation: Observation,
  actor: ActorContext,
  speciesInput: { scientificName: string; commonName?: string },
  now: string
): Observation {
  assertAuthorCanModify(observation, actor);

  return {
    ...observation,
    identificationStatus: "NOMEADO",
    species: buildSpecies(speciesInput, "AUTOR_MANUAL", now),
    updatedAt: now,
  };
}

export function acceptSuggestionOnObservation(
  observation: Observation,
  actor: ActorContext,
  suggestion: Suggestion,
  now: string
): Observation {
  assertAuthorCanModify(observation, actor);

  if (suggestion.observationId !== observation.id) {
    throw new DomainError(
      "SUGGESTION_MISMATCH",
      "A sugestão não pertence a esta observação."
    );
  }
  if (!isContentVisible(suggestion.moderationStatus)) {
    throw new DomainError(
      "SUGGESTION_NOT_ACTIVE",
      "Não é possível aceitar uma sugestão oculta ou removida."
    );
  }

  return {
    ...observation,
    identificationStatus: "NOMEADO",
    species: buildSpecies(
      {
        scientificName: suggestion.scientificName,
        ...(suggestion.commonName ? { commonName: suggestion.commonName } : {}),
      },
      "SUGESTAO_ACEITA",
      now,
      suggestion.id
    ),
    updatedAt: now,
  };
}

export function reopenObservationIdentification(
  observation: Observation,
  actor: ActorContext,
  now: string
): Observation {
  assertAuthorCanModify(observation, actor);

  if (observation.identificationStatus !== "NOMEADO") {
    throw new DomainError(
      "INVALID_STATE_TRANSITION",
      "A observação já está aguardando identificação."
    );
  }

  return {
    ...observation,
    identificationStatus: "DESCONHECIDO",
    species: null,
    updatedAt: now,
  };
}