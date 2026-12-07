export type IdentificationStatus = "DESCONHECIDO" | "NOMEADO";
export type IdentificationSource = "AUTOR_MANUAL" | "SUGESTAO_ACEITA";
export type ModerationStatus =
  | "ATIVO"
  | "OCULTO_POR_DENUNCIA"
  | "REMOVIDO"
  | "RESTAURADO";
export type SuggestionStatus = "PENDENTE" | "ACEITA";
export type MediaType = "FOTO" | "AUDIO";
export type ReportTargetType = "OBSERVATION" | "SUGGESTION";
export type NotificationType =
  | "NOVA_SUGESTAO"
  | "SUGESTAO_ACEITA"
  | "CONTEUDO_OCULTO";

export interface ActorContext {
  readonly userId: string;
}

export interface GroupSummary {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
}

export interface MediaAttachment {
  readonly id: string;
  readonly type: MediaType;
  readonly url: string;
  readonly mimeType: string;
}

export interface SpeciesIdentification {
  readonly scientificName: string;
  readonly commonName?: string;
  readonly source: IdentificationSource;
  readonly acceptedSuggestionId?: string;
  readonly identifiedAt: string;
}

export interface Observation {
  readonly id: string;
  readonly groupId: string | null;
  readonly group?: GroupSummary | null;
  readonly authorId: string;
  readonly location: string;
  readonly notes: string;
  readonly observedAt: string;
  readonly media: readonly MediaAttachment[];
  readonly identificationStatus: IdentificationStatus;
  readonly species: SpeciesIdentification | null;
  readonly moderationStatus: ModerationStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface Suggestion {
  readonly id: string;
  readonly observationId: string;
  readonly authorId: string;
  readonly scientificName: string;
  readonly commonName?: string;
  readonly rationale: string;
  readonly status: SuggestionStatus;
  readonly upvoterIds: readonly string[];
  readonly moderationStatus: ModerationStatus;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ReportRecord {
  readonly id: string;
  readonly targetType: ReportTargetType;
  readonly targetId: string;
  readonly reporterId: string;
  readonly reason: string;
  readonly createdAt: string;
}

export interface ModerationOutcome {
  readonly moderationStatus: ModerationStatus;
  readonly reportCount: number;
  readonly autoHidden: boolean;
}

export interface Notification {
  readonly id: string;
  readonly recipientId: string;
  readonly type: NotificationType;
  readonly referenceId: string;
  readonly message: string;
  readonly readAt: string | null;
  readonly createdAt: string;
}