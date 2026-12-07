import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/infra/security/password.ts";

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const defaultPasswordHash = hashPassword("bird1234");

  const groupVale = await prisma.group.upsert({
    where: { slug: "vale-paraiba" },
    update: {},
    create: {
      id: "group-vale-paraiba",
      name: "Observadores Vale do Paraíba",
      slug: "vale-paraiba",
      description:
        "Registros de avifauna da Bacia do Rio Paraíba do Sul, Serra da Mantiqueira e parques urbanos de SJC.",
    },
  });

  const groupSerra = await prisma.group.upsert({
    where: { slug: "serra-orgaos" },
    update: {},
    create: {
      id: "group-serra-orgaos",
      name: "Observadores Serra dos Órgãos",
      slug: "serra-orgaos",
      description:
        "Comunidade dedicada às aves endêmicas da Mata Atlântica de altitude na região serrana.",
    },
  });

  const bernardo = await prisma.user.upsert({
    where: { email: "bernardo@birdsearch.local" },
    update: {},
    create: {
      id: "user-bernardo",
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
      name: "Rafael",
      email: "rafael@birdsearch.local",
      passwordHash: defaultPasswordHash,
      role: "MEMBRO",
    },
  });

  const lucas = await prisma.user.upsert({
    where: { email: "lucas@birdsearch.local" },
    update: {},
    create: {
      id: "user-lucas",
      name: "Lucas",
      email: "lucas@birdsearch.local",
      passwordHash: defaultPasswordHash,
      role: "MEMBRO",
    },
  });

  // Post aberto no Feed Geral (sem grupo)
  await prisma.observation.upsert({
    where: { id: "obs-seed-geral-1" },
    update: {},
    create: {
      id: "obs-seed-geral-1",
      groupId: null,
      authorId: rafael.id,
      location: "Reserva Natural, Litoral Norte - SP",
      notes: "Ave pousada em fio próximo à mata de restinga.",
      observedAt: new Date("2026-12-06T08:10:00Z"),
      identificationStatus: "DESCONHECIDO",
      moderationStatus: "ATIVO",
      media: {
        create: [
          {
            id: "media-seed-geral-1",
            type: "FOTO",
            url: "https://placehold.co/800x500?text=Feed+Geral+-+Restinga",
            mimeType: "image/jpeg",
          },
        ],
      },
    },
  });

  // Post dentro do grupo Vale do Paraíba
  const obsVicentina = await prisma.observation.upsert({
    where: { id: "obs-seed-1" },
    update: {},
    create: {
      id: "obs-seed-1",
      groupId: groupVale.id,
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

  // Post dentro do grupo Serra dos Órgãos
  await prisma.observation.upsert({
    where: { id: "obs-seed-2" },
    update: {},
    create: {
      id: "obs-seed-2",
      groupId: groupSerra.id,
      authorId: lucas.id,
      location: "Trilha Suspensa, Teresópolis - RJ",
      notes: "Casal observado acompanhando bando misto.",
      observedAt: new Date("2026-12-06T07:15:00Z"),
      identificationStatus: "NOMEADO",
      scientificName: "Tangara seledon",
      commonName: "Saíra-sete-cores",
      identificationSource: "AUTOR_MANUAL",
      identifiedAt: new Date("2026-12-06T07:15:00Z"),
      moderationStatus: "ATIVO",
      media: {
        create: [
          {
            id: "media-seed-2",
            type: "FOTO",
            url: "https://placehold.co/800x500?text=Tangara+seledon",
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