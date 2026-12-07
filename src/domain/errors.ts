export type DomainErrorCode =
  | "TENANT_MISMATCH"
  | "FORBIDDEN_AUTHOR_ONLY"
  | "FORBIDDEN_RECIPIENT_ONLY"
  | "INVALID_MEDIA"
  | "INVALID_SPECIES"
  | "INVALID_RATIONALE"
  | "INVALID_STATE_TRANSITION"
  | "OBSERVATION_NOT_ACTIVE"
  | "SUGGESTION_MISMATCH"
  | "SUGGESTION_NOT_ACTIVE"
  | "SELF_VOTE_FORBIDDEN"
  | "DUPLICATE_VOTE"
  | "VOTE_NOT_FOUND"
  | "INVALID_REPORT_REASON"
  | "SELF_REPORT_FORBIDDEN"
  | "DUPLICATE_REPORT"
  | "TARGET_NOT_ACTIVE"
  | "INVALID_MODERATION_ACTION";

export class DomainError extends Error {
  public readonly code: DomainErrorCode;

  constructor(code: DomainErrorCode, message: string) {
    super(message);
    this.name = "DomainError";
    this.code = code;
  }
}