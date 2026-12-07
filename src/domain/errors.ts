export type DomainErrorCode =
  | "FORBIDDEN_AUTHOR_ONLY"
  | "FORBIDDEN_RECIPIENT_ONLY"
  | "SELF_VOTE_FORBIDDEN"
  | "SELF_REPORT_FORBIDDEN"
  | "DUPLICATE_VOTE"
  | "DUPLICATE_REPORT"
  | "INVALID_STATE_TRANSITION"
  | "OBSERVATION_NOT_ACTIVE"
  | "SUGGESTION_NOT_ACTIVE"
  | "TARGET_NOT_ACTIVE"
  | "VOTE_NOT_FOUND"
  | "INVALID_MEDIA"
  | "INVALID_SPECIES"
  | "INVALID_RATIONALE"
  | "INVALID_REPORT_REASON"
  | "SUGGESTION_MISMATCH"
  | "INVALID_MODERATION_ACTION";

export class DomainError extends Error {
  public readonly code: DomainErrorCode;

  constructor(code: DomainErrorCode, message: string) {
    super(message);
    this.name = "DomainError";
    this.code = code;
  }
}