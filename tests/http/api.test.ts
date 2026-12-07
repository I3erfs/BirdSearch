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

describe("API HTTP Express: Feed Geral + Grupos", () => {
  let tempDir = "";
  let prisma: PrismaClient;
  let server: Server;
  let baseUrl = "";

  before(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "birdsearch-http-groups-"));
    const dbFile = path.join(tempDir, "api-test.db");
    prisma = createPrismaClient(`file:${dbFile}`);

    const statements = applyMigrations(
      path.join(process.cwd(), "prisma", "migrations")
    );
    for (const stmt of statements) {
      await prisma.$executeRawUnsafe(stmt);
    }

    await prisma.group.create({
      data: {
        id: "g-1",
        name: "Vale do Paraíba",
        slug: "vale-paraiba",
        description: "Grupo regional",
      },
    });

    const passwordHash = hashPassword("senha123");
    await prisma.user.createMany({
      data: [
        {
          id: "u-1",
          name: "Autora",
          email: "autora@birdsearch.local",
          passwordHash,
        },
        {
          id: "u-2",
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

  it("publica no Feed Geral e em Grupo, acessa página exclusiva do Grupo e colabora", async () => {
    const loginAutora = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "autora@birdsearch.local",
        password: "senha123",
      }),
    });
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

    // Post no Feed Geral
    const createGeral = await fetch(`${baseUrl}/api/observations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${autoraAuth.token}`,
      },
      body: JSON.stringify({
        location: "Feed Geral SJC",
        media: [{ type: "FOTO", url: "/uploads/g.jpg", mimeType: "image/jpeg" }],
      }),
    });
    assert.equal(createGeral.status, 201);

    // Post dentro do Grupo
    const createGrupo = await fetch(`${baseUrl}/api/observations`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${autoraAuth.token}`,
      },
      body: JSON.stringify({
        groupId: "g-1",
        location: "Dentro do Grupo Vale",
        media: [{ type: "FOTO", url: "/uploads/v.jpg", mimeType: "image/jpeg" }],
      }),
    });
    assert.equal(createGrupo.status, 201);

    // Feed Geral retorna 2
    const feedRes = await fetch(`${baseUrl}/api/observations`, {
      headers: { Authorization: `Bearer ${colabAuth.token}` },
    });
    const feedBody = (await feedRes.json()) as { observations: unknown[] };
    assert.equal(feedBody.observations.length, 2);

    // Página exclusiva do Grupo retorna apenas 1
    const groupRes = await fetch(`${baseUrl}/api/groups/vale-paraiba`, {
      headers: { Authorization: `Bearer ${colabAuth.token}` },
    });
    assert.equal(groupRes.status, 200);
    const groupBody = (await groupRes.json()) as {
      group: { slug: string };
      observations: { location: string }[];
    };
    assert.equal(groupBody.group.slug, "vale-paraiba");
    assert.equal(groupBody.observations.length, 1);
    assert.equal(groupBody.observations[0]?.location, "Dentro do Grupo Vale");
  });
});