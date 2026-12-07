import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";
import { createPrismaClient } from "../../src/infra/db/prisma.ts";
import { ObservationService } from "../../src/application/use-cases/observation-service.ts";
import { CollaborationService } from "../../src/application/use-cases/collaboration-service.ts";

function applyMigrations(migrationsRoot: string): string[] {
  const dirs = fs
    .readdirSync(migrationsRoot, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  const statements: string[] = [];
  for (const dir of dirs) {
    const sqlPath = path.join(migrationsRoot, dir, "migration.sql");
    if (!fs.existsSync(sqlPath)) continue;
    const raw = fs.readFileSync(sqlPath, "utf-8");
    const parsed = raw
      .split(";")
      .map((s) =>
        s
          .split("\n")
          .filter((line) => !line.trim().startsWith("--"))
          .join("\n")
          .trim()
      )
      .filter((s) => s.length > 0);
    statements.push(...parsed);
  }
  return statements;
}

describe("Integração SQLite: Feed Geral + Páginas de Grupo", () => {
  let tempDir = "";
  let prisma: PrismaClient;
  let observationService: ObservationService;
  let collaborationService: CollaborationService;

  before(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "birdsearch-groups-"));
    const dbFile = path.join(tempDir, "test.db");
    prisma = createPrismaClient(`file:${dbFile}`);

    const statements = applyMigrations(
      path.join(process.cwd(), "prisma", "migrations")
    );
    for (const stmt of statements) {
      await prisma.$executeRawUnsafe(stmt);
    }

    await prisma.group.createMany({
      data: [
        {
          id: "g-sp",
          name: "Observadores Vale do Paraíba",
          slug: "vale-paraiba",
          description: "Aves do Vale",
        },
        {
          id: "g-rj",
          name: "Observadores Serra dos Órgãos",
          slug: "serra-orgaos",
          description: "Aves da Serra",
        },
      ],
    });

    await prisma.user.createMany({
      data: [
        {
          id: "u-autor",
          name: "Bernardo",
          email: "bernardo@birdsearch.local",
          passwordHash: "hash-1",
        },
        {
          id: "u-colab-1",
          name: "Clara",
          email: "clara@birdsearch.local",
          passwordHash: "hash-2",
        },
        {
          id: "u-colab-2",
          name: "Rafael",
          email: "rafael@birdsearch.local",
          passwordHash: "hash-3",
        },
      ],
    });

    observationService = new ObservationService(prisma);
    collaborationService = new CollaborationService(prisma);
  });

  after(async () => {
    await prisma.$disconnect();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("exibe posts do Feed Geral e de Grupos no Feed Geral, mas isola a página exclusiva de cada Grupo", async () => {
    const obsGeral = await observationService.publishObservation({
      actor: { userId: "u-autor" },
      groupId: null,
      location: "Praia de Ubatuba - SP",
      observedAt: "2026-12-07T06:00:00Z",
      media: [{ type: "FOTO", url: "/uploads/geral.jpg", mimeType: "image/jpeg" }],
    });

    const obsGrupoSp = await observationService.publishObservation({
      actor: { userId: "u-colab-1" },
      groupId: "g-sp",
      location: "Parque Vicentina Aranha, SJC",
      observedAt: "2026-12-07T06:30:00Z",
      media: [{ type: "FOTO", url: "/uploads/sp.jpg", mimeType: "image/jpeg" }],
    });

    const feedGeral = await observationService.listFeed();
    assert.equal(feedGeral.length, 2);
    assert.ok(feedGeral.some((o) => o.id === obsGeral.id && o.groupId === null));
    assert.ok(feedGeral.some((o) => o.id === obsGrupoSp.id && o.groupId === "g-sp"));

    const paginaSp = await observationService.getGroupPage("vale-paraiba");
    assert.equal(paginaSp.observations.length, 1);
    assert.equal(paginaSp.observations[0]?.id, obsGrupoSp.id);

    const paginaRj = await observationService.getGroupPage("serra-orgaos");
    assert.equal(paginaRj.observations.length, 0);

    const sugestao = await collaborationService.submitSuggestion({
      observationId: obsGrupoSp.id,
      actor: { userId: "u-colab-2" },
      scientificName: "Pitangus sulphuratus",
      commonName: "Bem-te-vi",
      rationale: "Faixa superciliar branca.",
    });

    const obsAceita = await observationService.acceptSuggestion(
      obsGrupoSp.id,
      sugestao.id,
      { userId: "u-colab-1" }
    );
    assert.equal(obsAceita.identificationStatus, "NOMEADO");
  });
});