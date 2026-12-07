import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";
import { createPrismaClient } from "../../src/infra/db/prisma.ts";
import { ObservationService } from "../../src/application/use-cases/observation-service.ts";
import { CollaborationService } from "../../src/application/use-cases/collaboration-service.ts";

describe("Integração SQLite + Casos de Uso (BS-07)", () => {
  let tempDir = "";
  let prisma: PrismaClient;
  let observationService: ObservationService;
  let collaborationService: CollaborationService;

  before(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "birdsearch-bs07-"));
    const dbFile = path.join(tempDir, "test.db");
    prisma = createPrismaClient(`file:${dbFile}`);

    const migrationSql = fs.readFileSync(
      path.join(
        process.cwd(),
        "prisma",
        "migrations",
        "20261207072143_init",
        "migration.sql"
      ),
      "utf-8"
    );

    const statements = migrationSql
      .split(";")
      .map((s) =>
        s
          .split("\n")
          .filter((line) => !line.trim().startsWith("--"))
          .join("\n")
          .trim()
      )
      .filter((s) => s.length > 0);

    for (const stmt of statements) {
      await prisma.$executeRawUnsafe(stmt);
    }

    await prisma.tenant.createMany({
      data: [
        { id: "tenant-sp", name: "Observadores Vale do Paraíba", slug: "sp" },
        { id: "tenant-rj", name: "Observadores Serra dos Órgãos", slug: "rj" },
      ],
    });

    await prisma.user.createMany({
      data: [
        {
          id: "u-autor",
          tenantId: "tenant-sp",
          name: "Bernardo",
          email: "bernardo@birdsearch.local",
          passwordHash: "hash-1",
        },
        {
          id: "u-colab-1",
          tenantId: "tenant-sp",
          name: "Clara",
          email: "clara@birdsearch.local",
          passwordHash: "hash-2",
        },
        {
          id: "u-colab-2",
          tenantId: "tenant-sp",
          name: "Rafael",
          email: "rafael@birdsearch.local",
          passwordHash: "hash-3",
        },
        {
          id: "u-colab-3",
          tenantId: "tenant-sp",
          name: "Marina",
          email: "marina@birdsearch.local",
          passwordHash: "hash-4",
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

  it("executa ciclo completo no SQLite: publicação, sugestão, upvote, aceite e notificação", async () => {
    const obs = await observationService.publishObservation({
      actor: { userId: "u-autor", tenantId: "tenant-sp" },
      location: "Parque Vicentina Aranha, SJC",
      notes: "Ave cantando no topo da árvore",
      observedAt: "2026-12-07T06:30:00Z",
      media: [
        {
          type: "FOTO",
          url: "/uploads/registro-1.jpg",
          mimeType: "image/jpeg",
        },
      ],
    });

    assert.equal(obs.identificationStatus, "DESCONHECIDO");

    const feedOutrTenant = await observationService.listFeed("tenant-rj");
    assert.equal(feedOutrTenant.length, 0);

    const sugestao = await collaborationService.submitSuggestion({
      observationId: obs.id,
      actor: { userId: "u-colab-1", tenantId: "tenant-sp" },
      scientificName: "Pitangus sulphuratus",
      commonName: "Bem-te-vi",
      rationale: "Faixa branca acima dos olhos e ventre amarelo intenso.",
    });

    const notifsAutor = await collaborationService.listNotifications({
      userId: "u-autor",
      tenantId: "tenant-sp",
    });
    assert.equal(notifsAutor.length, 1);
    assert.equal(notifsAutor[0]?.type, "NOVA_SUGESTAO");

    await collaborationService.addUpvote(sugestao.id, {
      userId: "u-colab-2",
      tenantId: "tenant-sp",
    });

    const detalhesAntes = await observationService.getDetails(obs.id, {
      userId: "u-autor",
      tenantId: "tenant-sp",
    });
    assert.equal(detalhesAntes.rankedSuggestions[0]?.upvoterIds.length, 1);

    const obsNomeada = await observationService.acceptSuggestion(
      obs.id,
      sugestao.id,
      { userId: "u-autor", tenantId: "tenant-sp" }
    );
    assert.equal(obsNomeada.identificationStatus, "NOMEADO");
    assert.equal(obsNomeada.species?.scientificName, "Pitangus sulphuratus");

    const notifsColab = await collaborationService.listNotifications({
      userId: "u-colab-1",
      tenantId: "tenant-sp",
    });
    assert.equal(notifsColab.length, 1);
    assert.equal(notifsColab[0]?.type, "SUGESTAO_ACEITA");
  });

  it("oculta sugestão automaticamente no SQLite após 3 denúncias únicas", async () => {
    const obs = await observationService.publishObservation({
      actor: { userId: "u-autor", tenantId: "tenant-sp" },
      location: "Banhado, SJC",
      observedAt: "2026-12-07T07:00:00Z",
      media: [
        {
          type: "FOTO",
          url: "/uploads/registro-2.jpg",
          mimeType: "image/jpeg",
        },
      ],
    });

    const sugestaoSpam = await collaborationService.submitSuggestion({
      observationId: obs.id,
      actor: { userId: "u-colab-1", tenantId: "tenant-sp" },
      scientificName: "Espécie Inventada",
      rationale: "Texto irrelevante",
    });

    await collaborationService.reportContent(
      "SUGGESTION",
      sugestaoSpam.id,
      { userId: "u-autor", tenantId: "tenant-sp" },
      "Informação falsa"
    );
    await collaborationService.reportContent(
      "SUGGESTION",
      sugestaoSpam.id,
      { userId: "u-colab-2", tenantId: "tenant-sp" },
      "Spam"
    );
    const terceiro = await collaborationService.reportContent(
      "SUGGESTION",
      sugestaoSpam.id,
      { userId: "u-colab-3", tenantId: "tenant-sp" },
      "Fora de escopo"
    );

    assert.equal(terceiro.autoHidden, true);
    assert.equal(terceiro.moderationStatus, "OCULTO_POR_DENUNCIA");

    const detalhes = await observationService.getDetails(obs.id, {
      userId: "u-autor",
      tenantId: "tenant-sp",
    });
    assert.equal(detalhes.rankedSuggestions.length, 0);
  });
});