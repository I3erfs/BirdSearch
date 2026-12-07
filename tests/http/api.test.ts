import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import type { Server } from "node:http";
import os from "node:os";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";
import { CollaborationService } from "../../src/application/use-cases/collaboration-service.ts";
import { ObservationService } from "../../src/application/use-cases/observation-service.ts";
import { createPrismaClient } from "../../src/infra/db/prisma.ts";
import { hashPassword } from "../../src/infra/security/password.ts";
import { createApp } from "../../src/interfaces/http/app.ts";

describe("API HTTP Express + Autenticação (BS-08)", () => {
  let tempDir = "";
  let prisma: PrismaClient;
  let server: Server;
  let baseUrl = "";

  before(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "birdsearch-bs08-"));
    const dbFile = path.join(tempDir, "api-test.db");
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

    await prisma.tenant.create({
      data: { id: "t-1", name: "Comunidade SP", slug: "sp" },
    });

    const passwordHash = hashPassword("senha123");
    await prisma.user.createMany({
      data: [
        {
          id: "u-1",
          tenantId: "t-1",
          name: "Autora",
          email: "autora@birdsearch.local",
          passwordHash,
        },
        {
          id: "u-2",
          tenantId: "t-1",
          name: "Colaborador",
          email: "colab@birdsearch.local",
          passwordHash,
        },
      ],
    });

    const app = createApp({
      prisma,
      observationService: new ObservationService(prisma),
      collaborationService: new CollaborationService(prisma),
      tokenSecret: "test-secret",
      uploadsDir: path.join(tempDir, "uploads"),
    });

    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const address = server.address();
        if (address && typeof address === "object") {
          baseUrl = `http://127.0.0.1:${address.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.$disconnect();
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("autentica usuários, bloqueia requisições sem token e executa fluxo HTTP completo", async () => {
    const unauthRes = await fetch(`${baseUrl}/api/observations`);
    assert.equal(unauthRes.status, 401);

    const loginAutora = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "autora@birdsearch.local",
        password: "senha123",
      }),
    });
    assert.equal(loginAutora.status, 200);
    const autoraAuth = (await loginAutora.json()) as { token: string };

    const loginColab = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "colab@birdsearch.local",
        password: "senha123",
      }),
    });
    const colabAuth = (await loginColab.json()) as { token: string };

    const createObsRes = await fetch(`${baseUrl}/api/observations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${autoraAuth.token}`,
      },
      body: JSON.stringify({
        location: "Parque da Cidade, SJC",
        notes: "Ave no galho baixo",
        media: [
          {
            type: "FOTO",
            url: "/uploads/foto-teste.jpg",
            mimeType: "image/jpeg",
          },
        ],
      }),
    });
    assert.equal(createObsRes.status, 201);
    const createdObsBody = (await createObsRes.json()) as {
      observation: { id: string; identificationStatus: string };
    };
    assert.equal(createdObsBody.observation.identificationStatus, "DESCONHECIDO");

    const createSugRes = await fetch(
      `${baseUrl}/api/observations/${createdObsBody.observation.id}/suggestions`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${colabAuth.token}`,
        },
        body: JSON.stringify({
          scientificName: "Turdus rufiventris",
          commonName: "Sabiá-laranjeira",
          rationale: "Ventre ferrugíneo característico e anel ocular amarelo.",
        }),
      }
    );
    assert.equal(createSugRes.status, 201);
    const createdSugBody = (await createSugRes.json()) as {
      suggestion: { id: string };
    };

    const forbiddenAccept = await fetch(
      `${baseUrl}/api/observations/${createdObsBody.observation.id}/accept-suggestion`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${colabAuth.token}`,
        },
        body: JSON.stringify({
          suggestionId: createdSugBody.suggestion.id,
        }),
      }
    );
    assert.equal(forbiddenAccept.status, 403);

    const acceptRes = await fetch(
      `${baseUrl}/api/observations/${createdObsBody.observation.id}/accept-suggestion`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${autoraAuth.token}`,
        },
        body: JSON.stringify({
          suggestionId: createdSugBody.suggestion.id,
        }),
      }
    );
    assert.equal(acceptRes.status, 200);
    const acceptedBody = (await acceptRes.json()) as {
      observation: { identificationStatus: string };
    };
    assert.equal(acceptedBody.observation.identificationStatus, "NOMEADO");
  });
});