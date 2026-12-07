import type { NextFunction, Request, Response } from "express";
import type { ActorContext } from "../../domain/types.ts";
import { verifyAuthToken } from "../../infra/security/token.ts";

export interface AuthenticatedRequest extends Request {
  actor?: ActorContext;
  userRole?: string;
}

export function createAuthMiddleware(tokenSecret: string) {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({
        error: "UNAUTHORIZED",
        message: "Token de autenticação ausente.",
      });
      return;
    }

    const token = authHeader.slice("Bearer ".length).trim();
    const payload = verifyAuthToken(token, tokenSecret);

    if (!payload) {
      res.status(401).json({
        error: "INVALID_TOKEN",
        message: "Token inválido ou expirado.",
      });
      return;
    }

    req.actor = {
      userId: payload.userId,
      tenantId: payload.tenantId,
    };
    req.userRole = payload.role;
    next();
  };
}