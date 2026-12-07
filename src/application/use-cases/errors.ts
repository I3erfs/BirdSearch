export type ApplicationErrorCode = "NOT_FOUND";

export class ApplicationError extends Error {
  public readonly code: ApplicationErrorCode;

  constructor(code: ApplicationErrorCode, message: string) {
    super(message);
    this.name = "ApplicationError";
    this.code = code;
  }
}