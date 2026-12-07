import fs from "node:fs";
import path from "node:path";
import express, { type Express } from "express";
import multer from "multer";
import type { PrismaClient } from "@prisma/client";
import type { CollaborationService } from "../../application/use-cases/collaboration-service.ts";
import type { ObservationService } from "../../application/use-cases/observation-service.ts";
import type {
  IdentificationStatus,
  MediaType,
  ReportTargetType,
} from "../../domain/types.ts";
import { verifyPassword } from "../../infra/security/password.ts";
import { signAuthToken } from "../../infra/security/token.ts";
import {
  createAuthMiddleware,
  type AuthenticatedRequest,
} from "./auth-middleware.ts";
import { errorHandler } from "./error-handler.ts";

export interface AppDependencies {
  readonly prisma: PrismaClient;
  readonly observationService: ObservationService;
  readonly collaborationService: CollaborationService;
  readonly tokenSecret: string;
  readonly uploadsDir?: string;
}

function getParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) {
    return value[0] ?? "";
  }
  return value ?? "";
}

export function createApp(deps: AppDependencies): Express {
  const app = express();
  const uploadsDir = deps.uploadsDir ?? path.join(process.cwd(), "uploads");
  fs.mkdirSync(uploadsDir, { recursive: true });

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
      const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "_");
      cb(null, `${Date.now()}-${safeName}`);
    },
  });
  const upload = multer({ storage });
  const requireAuth = createAuthMiddleware(deps.tokenSecret);

  app.use(express.json());
  app.use("/uploads", express.static(uploadsDir));

  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", service: "birdsearch-api" });
  });

  app.post("/api/auth/login", async (req, res, next) => {
    try {
      const email =
        typeof req.body?.email === "string"
          ? req.body.email.trim().toLowerCase()
          : "";
      const password =
        typeof req.body?.password === "string" ? req.body.password : "";

      if (!email || !password) {
        res.status(400).json({
          error: "INVALID_CREDENTIALS_INPUT",
          message: "Informe e-mail e senha.",
        });
        return;
      }

      const user = await deps.prisma.user.findUnique({
        where: { email },
      });

      if (!user || !verifyPassword(password, user.passwordHash)) {
        res.status(401).json({
          error: "INVALID_CREDENTIALS",
          message: "E-mail ou senha inválidos.",
        });
        return;
      }

      const token = signAuthToken(
        { userId: user.id, role: user.role },
        deps.tokenSecret
      );

      res.json({
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      });
    } catch (err) {
      next(err);
    }
  });

  app.get(
    "/api/auth/me",
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const actor = req.actor!;
        const user = await deps.prisma.user.findUnique({
          where: { id: actor.userId },
        });

        if (!user) {
          res.status(404).json({
            error: "USER_NOT_FOUND",
            message: "Usuário autenticado não encontrado.",
          });
          return;
        }

        res.json({
          user: {
            id: user.id,
            name: user.name,
            email: user.email,
            role: user.role,
          },
        });
      } catch (err) {
        next(err);
      }
    }
  );

  // Rotas de Grupos (estilo Subreddit)
  app.get("/api/groups", requireAuth, async (_req, res, next) => {
    try {
      const groups = await deps.observationService.listGroups();
      res.json({ groups });
    } catch (err) {
      next(err);
    }
  });

  app.post("/api/groups", requireAuth, async (req, res, next) => {
    try {
      const name = typeof req.body?.name === "string" ? req.body.name : "";
      const slug =
        typeof req.body?.slug === "string" ? req.body.slug : undefined;
      const description =
        typeof req.body?.description === "string"
          ? req.body.description
          : undefined;

      const group = await deps.observationService.createGroup({
        name,
        ...(slug ? { slug } : {}),
        ...(description ? { description } : {}),
      });
      res.status(201).json({ group });
    } catch (err) {
      next(err);
    }
  });

  app.get("/api/groups/:slug", requireAuth, async (req, res, next) => {
    try {
      const rawStatus = req.query.status;
      const statusFilter: IdentificationStatus | undefined =
        rawStatus === "DESCONHECIDO" || rawStatus === "NOMEADO"
          ? rawStatus
          : undefined;

      const page = await deps.observationService.getGroupPage(
        getParam(req.params.slug),
        statusFilter
      );
      res.json(page);
    } catch (err) {
      next(err);
    }
  });

  // Feed Geral e Observações
  app.get("/api/observations", requireAuth, async (req, res, next) => {
    try {
      const rawStatus = req.query.status;
      const statusFilter: IdentificationStatus | undefined =
        rawStatus === "DESCONHECIDO" || rawStatus === "NOMEADO"
          ? rawStatus
          : undefined;

      const rawGroupId =
        typeof req.query.groupId === "string" ? req.query.groupId.trim() : "";

      const observations = await deps.observationService.listFeed({
        ...(rawGroupId ? { groupId: rawGroupId } : {}),
        ...(statusFilter ? { statusFilter } : {}),
      });
      res.json({ observations });
    } catch (err) {
      next(err);
    }
  });

  app.post(
    "/api/observations",
    requireAuth,
    upload.array("files", 5),
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const actor = req.actor!;
        const location =
          typeof req.body?.location === "string" ? req.body.location : "";
        const notes =
          typeof req.body?.notes === "string" ? req.body.notes : undefined;
        const observedAt =
          typeof req.body?.observedAt === "string"
            ? req.body.observedAt
            : new Date().toISOString();
        const rawGroupId =
          typeof req.body?.groupId === "string" ? req.body.groupId.trim() : "";
        const groupId = rawGroupId.length > 0 ? rawGroupId : null;

        const uploadedFiles = Array.isArray(req.files) ? req.files : [];
        let media: { type: MediaType; url: string; mimeType: string }[] = [];

        if (uploadedFiles.length > 0) {
          media = uploadedFiles.map((file) => ({
            type: file.mimetype.startsWith("audio/") ? "AUDIO" : "FOTO",
            url: `/uploads/${file.filename}`,
            mimeType: file.mimetype,
          }));
        } else if (Array.isArray(req.body?.media)) {
          media = req.body.media.map(
            (item: { type?: string; url?: string; mimeType?: string }) => ({
              type: item.type === "AUDIO" ? "AUDIO" : "FOTO",
              url: typeof item.url === "string" ? item.url : "",
              mimeType: typeof item.mimeType === "string" ? item.mimeType : "",
            })
          );
        }

        const scientificName =
          typeof req.body?.scientificName === "string"
            ? req.body.scientificName.trim()
            : "";
        const commonName =
          typeof req.body?.commonName === "string"
            ? req.body.commonName.trim()
            : "";

        const observation = await deps.observationService.publishObservation({
          actor,
          groupId,
          location,
          ...(notes !== undefined ? { notes } : {}),
          observedAt,
          media,
          ...(scientificName
            ? {
                initialSpecies: {
                  scientificName,
                  ...(commonName ? { commonName } : {}),
                },
              }
            : {}),
        });

        res.status(201).json({ observation });
      } catch (err) {
        next(err);
      }
    }
  );

  app.get("/api/observations/:id", requireAuth, async (req, res, next) => {
    try {
      const details = await deps.observationService.getDetails(
        getParam(req.params.id)
      );
      res.json(details);
    } catch (err) {
      next(err);
    }
  });

  app.patch(
    "/api/observations/:id/identify",
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const actor = req.actor!;
        const scientificName =
          typeof req.body?.scientificName === "string"
            ? req.body.scientificName
            : "";
        const commonName =
          typeof req.body?.commonName === "string"
            ? req.body.commonName
            : undefined;

        const observation = await deps.observationService.identifyManually(
          getParam(req.params.id),
          actor,
          {
            scientificName,
            ...(commonName ? { commonName } : {}),
          }
        );
        res.json({ observation });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    "/api/observations/:id/accept-suggestion",
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const actor = req.actor!;
        const suggestionId =
          typeof req.body?.suggestionId === "string"
            ? req.body.suggestionId
            : "";

        const observation = await deps.observationService.acceptSuggestion(
          getParam(req.params.id),
          suggestionId,
          actor
        );
        res.json({ observation });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    "/api/observations/:id/reopen",
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const actor = req.actor!;
        const observation = await deps.observationService.reopenIdentification(
          getParam(req.params.id),
          actor
        );
        res.json({ observation });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    "/api/observations/:id/suggestions",
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const actor = req.actor!;
        const scientificName =
          typeof req.body?.scientificName === "string"
            ? req.body.scientificName
            : "";
        const commonName =
          typeof req.body?.commonName === "string"
            ? req.body.commonName
            : undefined;
        const rationale =
          typeof req.body?.rationale === "string" ? req.body.rationale : "";

        const suggestion = await deps.collaborationService.submitSuggestion({
          observationId: getParam(req.params.id),
          actor,
          scientificName,
          ...(commonName ? { commonName } : {}),
          rationale,
        });
        res.status(201).json({ suggestion });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    "/api/suggestions/:id/upvote",
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const actor = req.actor!;
        const suggestion = await deps.collaborationService.addUpvote(
          getParam(req.params.id),
          actor
        );
        res.json({ suggestion });
      } catch (err) {
        next(err);
      }
    }
  );

  app.delete(
    "/api/suggestions/:id/upvote",
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const actor = req.actor!;
        const suggestion = await deps.collaborationService.removeUpvote(
          getParam(req.params.id),
          actor
        );
        res.json({ suggestion });
      } catch (err) {
        next(err);
      }
    }
  );

  app.post(
    "/api/reports",
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const actor = req.actor!;
        const rawTargetType = req.body?.targetType;
        if (rawTargetType !== "OBSERVATION" && rawTargetType !== "SUGGESTION") {
          res.status(400).json({
            error: "INVALID_TARGET_TYPE",
            message: "O tipo de alvo deve ser OBSERVATION ou SUGGESTION.",
          });
          return;
        }

        const targetType: ReportTargetType = rawTargetType;
        const targetId =
          typeof req.body?.targetId === "string" ? req.body.targetId : "";
        const reason =
          typeof req.body?.reason === "string" ? req.body.reason : "";

        const outcome = await deps.collaborationService.reportContent(
          targetType,
          targetId,
          actor,
          reason
        );
        res.status(201).json({ outcome });
      } catch (err) {
        next(err);
      }
    }
  );

  app.get(
    "/api/notifications",
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const actor = req.actor!;
        const notifications =
          await deps.collaborationService.listNotifications(actor);
        res.json({ notifications });
      } catch (err) {
        next(err);
      }
    }
  );

  app.patch(
    "/api/notifications/:id/read",
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const actor = req.actor!;
        const notification = await deps.collaborationService.markAsRead(
          getParam(req.params.id),
          actor
        );
        res.json({ notification });
      } catch (err) {
        next(err);
      }
    }
  );

  app.use(errorHandler);
  return app;
}