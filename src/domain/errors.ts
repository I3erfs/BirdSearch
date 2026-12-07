export type DomainErrorCode =
  | "TENANT_MISMATCH"
  | "FORBIDDEN_AUTHOR_ONLY"
  | "INVALID_MEDIA"
  | "INVALID_SPECIES"
  | "INVALID_STATE_TRANSITION"
  | "OBSERVATION_NOT_ACTIVE"
  | "SUGGESTION_MISMATCH";

export class DomainError extends Error {
  public readonly code: DomainErrorCode;

  constructor(code: DomainErrorCode, message: string) {
    super(message);
    this.name = "DomainError";
    this.code = code;
  }
}