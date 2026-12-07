import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import {
  acceptSuggestionOnObservation,
  createObservation,
  nameObservationManually,
  reopenObservationIdentification,
} from "../../domain/observation.ts";
import {
  markSuggestionAccepted,
  rankSuggestionsByConsensus,
  resetSuggestionToPending,
} from "../../domain/suggestion.ts";
import { notifySuggestionAccepted } from "../../domain/notification.ts";
import type {
  ActorContext,
  IdentificationStatus,
  MediaType,
  Observation,
  Suggestion,
} from "../../domain/types.ts";
import {
  mapObservationToDomain,
  mapSuggestionToDomain,
} from "../../infra/repositories/prisma-mappers.ts";
import { ApplicationError } from "../errors.ts";

export interface PublishObservationCommand {
  readonly actor: ActorContext;
  readonly groupId?: string | null;
  readonly location: string;
  readonly notes?: string;
  readonly observedAt: string;
  readonly media: readonly {
    readonly type: MediaType;
    readonly url: string;
    readonly mimeType: string;
  }[];
  readonly initialSpecies?: {
    readonly scientificName: string;
    readonly commonName?: string;
  };
}

export interface ObservationDetailsResult {
  readonly observation: Observation;
  readonly rankedSuggestions: readonly Suggestion[];
}

export interface GroupOverview {
  readonly id: string;
  readonly name: string;
  readonly slug: string;
  readonly description: string;
  readonly observationCount: number;
}

export class ObservationService {
  private readonly prisma: PrismaClient;

  constructor(prisma: PrismaClient) {
    this.prisma = prisma;
  }

  async listGroups(): Promise<GroupOverview[]> {
    const groups = await this.prisma.group.findMany({
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: {
            observations: {
              where: { moderationStatus: { in: ["ATIVO", "RESTAURADO"] } },
            },
          },
        },
      },
    });

    return groups.map((g) => ({
      id: g.id,
      name: g.name,
      slug: g.slug,
      description: g.description,
      observationCount: g._count.observations,
    }));
  }

  async createGroup(input: {
    name: string;
    slug?: string;
    description?: string;
  }): Promise<GroupOverview> {
    const name = input.name.trim();
    if (!name) {
      throw new ApplicationError("NOT_FOUND", "Informe o nome do grupo.");
    }

    const baseSlug = (input.slug?.trim() || name)
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

    const created = await this.prisma.group.create({
      data: {
        id: randomUUID(),
        name,
        slug: baseSlug || randomUUID().slice(0, 8),
        description: input.description?.trim() ?? "",
      },
    });

    return {
      id: created.id,
      name: created.name,
      slug: created.slug,
      description: created.description,
      observationCount: 0,
    };
  }

  async getGroupPage(
    slug: string,
    statusFilter?: IdentificationStatus
  ): Promise<{ group: GroupOverview; observations: Observation[] }> {
    const group = await this.prisma.group.findUnique({
      where: { slug },
      include: {
        _count: {
          select: {
            observations: {
              where: { moderationStatus: { in: ["ATIVO", "RESTAURADO"] } },
            },
          },
        },
      },
    });

    if (!group) {
      throw new ApplicationError("NOT_FOUND", "Grupo não encontrado.");
    }

    const observations = await this.listFeed({
      groupId: group.id,
      ...(statusFilter ? { statusFilter } : {}),
    });

    return {
      group: {
        id: group.id,
        name: group.name,
        slug: group.slug,
        description: group.description,
        observationCount: group._count.observations,
      },
      observations,
    };
  }

  async publishObservation(
    command: PublishObservationCommand
  ): Promise<Observation> {
    const groupId = command.groupId?.trim() || null;

    if (groupId) {
      const groupExists = await this.prisma.group.findUnique({
        where: { id: groupId },
      });
      if (!groupExists) {
        throw new ApplicationError("NOT_FOUND", "Grupo selecionado não existe.");
      }
    }

    const now = new Date().toISOString();
    const obsId = randomUUID();

    const domainObs = createObservation({
      id: obsId,
      groupId,
      authorId: command.actor.userId,
      location: command.location,
      ...(command.notes !== undefined ? { notes: command.notes } : {}),
      observedAt: command.observedAt,
      media: command.media.map((item) => ({
        id: randomUUID(),
        type: item.type,
        url: item.url,
        mimeType: item.mimeType,
      })),
      ...(command.initialSpecies
        ? { initialSpecies: command.initialSpecies }
        : {}),
      now,
    });

    const saved = await this.prisma.observation.create({
      data: {
        id: domainObs.id,
        groupId: domainObs.groupId,
        authorId: domainObs.authorId,
        location: domainObs.location,
        notes: domainObs.notes,
        observedAt: new Date(domainObs.observedAt),
        identificationStatus: domainObs.identificationStatus,
        scientificName: domainObs.species?.scientificName ?? null,
        commonName: domainObs.species?.commonName ?? null,
        identificationSource: domainObs.species?.source ?? null,
        identifiedAt: domainObs.species
          ? new Date(domainObs.species.identifiedAt)
          : null,
        moderationStatus: domainObs.moderationStatus,
        createdAt: new Date(domainObs.createdAt),
        updatedAt: new Date(domainObs.updatedAt),
        media: {
          create: domainObs.media.map((m) => ({
            id: m.id,
            type: m.type,
            url: m.url,
            mimeType: m.mimeType,
          })),
        },
      },
      include: { media: true, group: true },
    });

    return mapObservationToDomain(saved);
  }

  async listFeed(filters?: {
    groupId?: string;
    statusFilter?: IdentificationStatus;
  }): Promise<Observation[]> {
    const rows = await this.prisma.observation.findMany({
      where: {
        moderationStatus: { in: ["ATIVO", "RESTAURADO"] },
        ...(filters?.groupId ? { groupId: filters.groupId } : {}),
        ...(filters?.statusFilter
          ? { identificationStatus: filters.statusFilter }
          : {}),
      },
      include: { media: true, group: true },
      orderBy: { createdAt: "desc" },
    });

    return rows.map(mapObservationToDomain);
  }

  async getDetails(observationId: string): Promise<ObservationDetailsResult> {
    const row = await this.prisma.observation.findUnique({
      where: { id: observationId },
      include: {
        media: true,
        group: true,
        suggestions: {
          include: { upvotes: true },
        },
      },
    });

    if (!row) {
      throw new ApplicationError("NOT_FOUND", "Observação não encontrada.");
    }

    const observation = mapObservationToDomain(row);
    const domainSuggestions = row.suggestions.map(mapSuggestionToDomain);

    return {
      observation,
      rankedSuggestions: rankSuggestionsByConsensus(domainSuggestions),
    };
  }

  async identifyManually(
    observationId: string,
    actor: ActorContext,
    speciesInput: { scientificName: string; commonName?: string }
  ): Promise<Observation> {
    const row = await this.prisma.observation.findUnique({
      where: { id: observationId },
      include: {
        media: true,
        group: true,
        suggestions: { include: { upvotes: true } },
      },
    });

    if (!row) {
      throw new ApplicationError("NOT_FOUND", "Observação não encontrada.");
    }

    const now = new Date().toISOString();
    const currentObs = mapObservationToDomain(row);
    const updatedObs = nameObservationManually(
      currentObs,
      actor,
      speciesInput,
      now
    );

    const previouslyAccepted = row.suggestions.find(
      (s) => s.status === "ACEITA"
    );

    const saved = await this.prisma.$transaction(async (tx) => {
      if (previouslyAccepted) {
        const resetDomain = resetSuggestionToPending(
          mapSuggestionToDomain(previouslyAccepted),
          now
        );
        await tx.suggestion.update({
          where: { id: resetDomain.id },
          data: { status: resetDomain.status, updatedAt: new Date(now) },
        });
      }

      return tx.observation.update({
        where: { id: updatedObs.id },
        data: {
          identificationStatus: updatedObs.identificationStatus,
          scientificName: updatedObs.species?.scientificName ?? null,
          commonName: updatedObs.species?.commonName ?? null,
          identificationSource: updatedObs.species?.source ?? null,
          acceptedSuggestionId: null,
          identifiedAt: updatedObs.species
            ? new Date(updatedObs.species.identifiedAt)
            : null,
          updatedAt: new Date(now),
        },
        include: { media: true, group: true },
      });
    });

    return mapObservationToDomain(saved);
  }

  async acceptSuggestion(
    observationId: string,
    suggestionId: string,
    actor: ActorContext
  ): Promise<Observation> {
    const obsRow = await this.prisma.observation.findUnique({
      where: { id: observationId },
      include: {
        media: true,
        group: true,
        suggestions: { include: { upvotes: true } },
      },
    });

    if (!obsRow) {
      throw new ApplicationError("NOT_FOUND", "Observação não encontrada.");
    }

    const targetSugRow = obsRow.suggestions.find((s) => s.id === suggestionId);
    if (!targetSugRow) {
      throw new ApplicationError("NOT_FOUND", "Sugestão não encontrada.");
    }

    const now = new Date().toISOString();
    const currentObs = mapObservationToDomain(obsRow);
    const targetSug = mapSuggestionToDomain(targetSugRow);

    const updatedObs = acceptSuggestionOnObservation(
      currentObs,
      actor,
      targetSug,
      now
    );
    const acceptedSug = markSuggestionAccepted(targetSug, now);
    const notification = notifySuggestionAccepted({
      id: randomUUID(),
      observation: updatedObs,
      suggestion: acceptedSug,
      now,
    });

    const previouslyAccepted = obsRow.suggestions.find(
      (s) => s.status === "ACEITA" && s.id !== acceptedSug.id
    );

    const saved = await this.prisma.$transaction(async (tx) => {
      if (previouslyAccepted) {
        const resetDomain = resetSuggestionToPending(
          mapSuggestionToDomain(previouslyAccepted),
          now
        );
        await tx.suggestion.update({
          where: { id: resetDomain.id },
          data: { status: resetDomain.status, updatedAt: new Date(now) },
        });
      }

      await tx.suggestion.update({
        where: { id: acceptedSug.id },
        data: { status: acceptedSug.status, updatedAt: new Date(now) },
      });

      if (notification) {
        await tx.notification.create({
          data: {
            id: notification.id,
            recipientId: notification.recipientId,
            type: notification.type,
            referenceId: notification.referenceId,
            message: notification.message,
            readAt: null,
            createdAt: new Date(notification.createdAt),
          },
        });
      }

      return tx.observation.update({
        where: { id: updatedObs.id },
        data: {
          identificationStatus: updatedObs.identificationStatus,
          scientificName: updatedObs.species?.scientificName ?? null,
          commonName: updatedObs.species?.commonName ?? null,
          identificationSource: updatedObs.species?.source ?? null,
          acceptedSuggestionId: acceptedSug.id,
          identifiedAt: updatedObs.species
            ? new Date(updatedObs.species.identifiedAt)
            : null,
          updatedAt: new Date(now),
        },
        include: { media: true, group: true },
      });
    });

    return mapObservationToDomain(saved);
  }

  async reopenIdentification(
    observationId: string,
    actor: ActorContext
  ): Promise<Observation> {
    const obsRow = await this.prisma.observation.findUnique({
      where: { id: observationId },
      include: {
        media: true,
        group: true,
        suggestions: { include: { upvotes: true } },
      },
    });

    if (!obsRow) {
      throw new ApplicationError("NOT_FOUND", "Observação não encontrada.");
    }

    const now = new Date().toISOString();
    const currentObs = mapObservationToDomain(obsRow);
    const reopenedObs = reopenObservationIdentification(currentObs, actor, now);

    const previouslyAccepted = obsRow.suggestions.find(
      (s) => s.status === "ACEITA"
    );

    const saved = await this.prisma.$transaction(async (tx) => {
      if (previouslyAccepted) {
        const resetDomain = resetSuggestionToPending(
          mapSuggestionToDomain(previouslyAccepted),
          now
        );
        await tx.suggestion.update({
          where: { id: resetDomain.id },
          data: { status: resetDomain.status, updatedAt: new Date(now) },
        });
      }

      return tx.observation.update({
        where: { id: reopenedObs.id },
        data: {
          identificationStatus: reopenedObs.identificationStatus,
          scientificName: null,
          commonName: null,
          identificationSource: null,
          acceptedSuggestionId: null,
          identifiedAt: null,
          updatedAt: new Date(now),
        },
        include: { media: true, group: true },
      });
    });

    return mapObservationToDomain(saved);
  }
}