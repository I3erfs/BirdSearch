import type { NextFunction, Request, Response } from "express";
import { ApplicationError } from "../../application/errors.ts";
import { DomainError, type DomainErrorCode } from "../../domain/errors.ts";

const DOMAIN_ERROR_HTTP_STATUS: Record<DomainErrorCode, number> = {
  TENANT_MISMATCH: 403,
  FORBIDDEN_AUTHOR_ONLY: 403,
  FORBIDDEN_RECIPIENT_ONLY: 403,
  SELF_VOTE_FORBIDDEN: 403,
  SELF_REPORT_FORBIDDEN: 403,
  DUPLICATE_VOTE: 409,
  DUPLICATE_REPORT: 409,
  INVALID_STATE_TRANSITION: 409,
  OBSERVATION_NOT_ACTIVE: 409,
  SUGGESTION_NOT_ACTIVE: 409,
  TARGET_NOT_ACTIVE: 409,
  VOTE_NOT_FOUND: 404,
  INVALID_MEDIA: 400,
  INVALID_SPECIES: 400,
  INVALID_RATIONALE: 400,
  INVALID_REPORT_REASON: 400,
  SUGGESTION_MISMATCH: 400,
  INVALID_MODERATION_ACTION: 400,
};

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof DomainError) {
    const status = DOMAIN_ERROR_HTTP_STATUS[err.code] ?? 400;
    res.status(status).json({
      error: err.code,
      message: err.message,
    });
    return;
  }

  if (err instanceof ApplicationError) {
    const status = err.code === "NOT_FOUND" ? 404 : 400;
    res.status(status).json({
      error: err.code,
      message: err.message,
    });
    return;
  }

  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({
      error: "INVALID_JSON",
      message: "Corpo da requisição JSON inválido.",
    });
    return;
  }

  console.error("Erro inesperado na API:", err);
  res.status(500).json({
    error: "INTERNAL_SERVER_ERROR",
    message: "Erro interno ao processar a requisição.",
  });
}