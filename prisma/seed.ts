import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/infra/security/password.ts";

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const defaultPasswordHash = hashPassword("bird1234");

  const tenantVale = await prisma.tenant.upsert({
    where: { slug: "vale-paraiba" },
    update: {},
    create: {
      id: "tenant-vale-paraiba",
      name: "Observadores Vale do Paraíba",
      slug: "vale-paraiba",
    },
  });

  const tenantSerra = await prisma.tenant.upsert({
    where: { slug: "serra-orgaos" },
    update: {},
    create: {
      id: "tenant-serra-orgaos",
      name: "Observadores Serra dos Órgãos",
      slug: "serra-orgaos",
    },
  });

  const bernardo = await prisma.user.upsert({
    where: { email: "bernardo@birdsearch.local" },
    update: {},
    create: {
      id: "user-bernardo",
      tenantId: tenantVale.id,
      name: "Bernardo",
      email: "bernardo@birdsearch.local",
      passwordHash: defaultPasswordHash,
      role: "MODERADOR",
    },
  });

  const clara = await prisma.user.upsert({
    where: { email: "clara@birdsearch.local" },
    update: {},
    create: {
      id: "user-clara",
      tenantId: tenantVale.id,
      name: "Clara",
      email: "clara@birdsearch.local",
      passwordHash: defaultPasswordHash,
      role: "MEMBRO",
    },
  });

  const rafael = await prisma.user.upsert({
    where: { email: "rafael@birdsearch.local" },
    update: {},
    create: {
      id: "user-rafael",
      tenantId: tenantVale.id,
      name: "Rafael",
      email: "rafael@birdsearch.local",
      passwordHash: defaultPasswordHash,
      role: "MEMBRO",
    },
  });

  await prisma.user.upsert({
    where: { email: "lucas@birdsearch.local" },
    update: {},
    create: {
      id: "user-lucas",
      tenantId: tenantSerra.id,
      name: "Lucas",
      email: "lucas@birdsearch.local",
      passwordHash: defaultPasswordHash,
      role: "MEMBRO",
    },
  });

  const obsVicentina = await prisma.observation.upsert({
    where: { id: "obs-seed-1" },
    update: {},
    create: {
      id: "obs-seed-1",
      tenantId: tenantVale.id,
      authorId: bernardo.id,
      location: "Parque Vicentina Aranha, São José dos Campos - SP",
      notes: "Ave vocalizando no topo de uma tipuana logo após o amanhecer.",
      observedAt: new Date("2026-12-06T06:40:00Z"),
      identificationStatus: "DESCONHECIDO",
      moderationStatus: "ATIVO",
      media: {
        create: [
          {
            id: "media-seed-1",
            type: "FOTO",
            url: "https://placehold.co/800x500?text=Avistamento+Vicentina+Aranha",
            mimeType: "image/jpeg",
          },
        ],
      },
    },
  });

  await prisma.observation.upsert({
    where: { id: "obs-seed-2" },
    update: {},
    create: {
      id: "obs-seed-2",
      tenantId: tenantVale.id,
      authorId: clara.id,
      location: "Parque Ribeirão Vermelho, São José dos Campos - SP",
      notes: "Forrageando próximo ao solo perto da pista de caminhada.",
      observedAt: new Date("2026-12-06T07:15:00Z"),
      identificationStatus: "NOMEADO",
      scientificName: "Furnarius rufus",
      commonName: "João-de-barro",
      identificationSource: "AUTOR_MANUAL",
      identifiedAt: new Date("2026-12-06T07:15:00Z"),
      moderationStatus: "ATIVO",
      media: {
        create: [
          {
            id: "media-seed-2",
            type: "FOTO",
            url: "https://placehold.co/800x500?text=Furnarius+rufus",
            mimeType: "image/jpeg",
          },
        ],
      },
    },
  });

  const sugPitangus = await prisma.suggestion.upsert({
    where: { id: "sug-seed-1" },
    update: {},
    create: {
      id: "sug-seed-1",
      observationId: obsVicentina.id,
      tenantId: tenantVale.id,
      authorId: clara.id,
      scientificName: "Pitangus sulphuratus",
      commonName: "Bem-te-vi",
      rationale: "Faixa superciliar branca larga, píleo escuro e bico longo.",
      status: "PENDENTE",
      moderationStatus: "ATIVO",
    },
  });

  await prisma.suggestionUpvote.upsert({
    where: {
      suggestionId_userId: {
        suggestionId: sugPitangus.id,
        userId: rafael.id,
      },
    },
    update: {},
    create: {
      id: "vote-seed-1",
      suggestionId: sugPitangus.id,
      userId: rafael.id,
    },
  });

  console.log("Seed concluído com sucesso!");
}

main()
  .catch((err) => {
    console.error("Erro ao executar seed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });