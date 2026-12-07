import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DomainError } from "../../src/domain/errors.ts";
import {
  acceptSuggestionOnObservation,
  createObservation,
  nameObservationManually,
  reopenObservationIdentification,
} from "../../src/domain/observation.ts";
import type { MediaAttachment } from "../../src/domain/types.ts";

const fotoValida: MediaAttachment = {
  id: "media-1",
  type: "FOTO",
  url: "/uploads/sabia.jpg",
  mimeType: "image/jpeg",
};

describe("Domínio de Observação (BS-03)", () => {
  it("cria observação sem espécie com status inicial DESCONHECIDO", () => {
    const obs = createObservation({
      id: "obs-1",
      tenantId: "tenant-sp",
      authorId: "user-autor",
      location: "Parque Vicentina Aranha, SJC",
      notes: "Pousado em ipê-amarelo ao amanhecer",
      observedAt: "2026-12-07T06:30:00Z",
      media: [fotoValida],
      now: "2026-12-07T06:35:00Z",
    });

    assert.equal(obs.identificationStatus, "DESCONHECIDO");
    assert.equal(obs.species, null);
    assert.equal(obs.moderationStatus, "ATIVO");
  });

  it("cria observação já NOMEADA quando o autor informa a espécie na criação", () => {
    const obs = createObservation({
      id: "obs-2",
      tenantId: "tenant-sp",
      authorId: "user-autor",
      location: "Banhado, SJC",
      observedAt: "2026-12-07T07:00:00Z",
      media: [fotoValida],
      initialSpecies: {
        scientificName: "Turdus rufiventris",
        commonName: "Sabiá-laranjeira",
      },
      now: "2026-12-07T07:05:00Z",
    });

    assert.equal(obs.identificationStatus, "NOMEADO");
    assert.equal(obs.species?.scientificName, "Turdus rufiventris");
    assert.equal(obs.species?.source, "AUTOR_MANUAL");
  });

  it("rejeita criação sem mídia ou com MIME incompatível", () => {
    assert.throws(
      () =>
        createObservation({
          id: "obs-err",
          tenantId: "tenant-sp",
          authorId: "user-autor",
          location: "SJC",
          observedAt: "2026-12-07T07:00:00Z",
          media: [],
          now: "2026-12-07T07:05:00Z",
        }),
      (err: unknown) => err instanceof DomainError && err.code === "INVALID_MEDIA"
    );
  });

  it("permite ao autor aceitar sugestão da comunidade e transiciona para NOMEADO", () => {
    const obs = createObservation({
      id: "obs-3",
      tenantId: "tenant-sp",
      authorId: "user-autor",
      location: "Parque Santos Dumont, SJC",
      observedAt: "2026-12-07T08:00:00Z",
      media: [fotoValida],
      now: "2026-12-07T08:05:00Z",
    });

    const nomeada = acceptSuggestionOnObservation(
      obs,
      { userId: "user-autor", tenantId: "tenant-sp" },
      {
        id: "sug-10",
        observationId: "obs-3",
        tenantId: "tenant-sp",
        scientificName: "Pitangus sulphuratus",
        commonName: "Bem-te-vi",
        moderationStatus: "ATIVO",
      },
      "2026-12-07T09:00:00Z"
    );

    assert.equal(nomeada.identificationStatus, "NOMEADO");
    assert.equal(nomeada.species?.source, "SUGESTAO_ACEITA");
    assert.equal(nomeada.species?.acceptedSuggestionId, "sug-10");
  });

  it("bloqueia alteração por usuário que não é o autor ou de outro tenant", () => {
    const obs = createObservation({
      id: "obs-4",
      tenantId: "tenant-sp",
      authorId: "user-autor",
      location: "SJC",
      observedAt: "2026-12-07T08:00:00Z",
      media: [fotoValida],
      now: "2026-12-07T08:05:00Z",
    });

    assert.throws(
      () =>
        nameObservationManually(
          obs,
          { userId: "outro-usuario", tenantId: "tenant-sp" },
          { scientificName: "Pitangus sulphuratus" },
          "2026-12-07T09:00:00Z"
        ),
      (err: unknown) =>
        err instanceof DomainError && err.code === "FORBIDDEN_AUTHOR_ONLY"
    );

    assert.throws(
      () =>
        nameObservationManually(
          obs,
          { userId: "user-autor", tenantId: "tenant-outro" },
          { scientificName: "Pitangus sulphuratus" },
          "2026-12-07T09:00:00Z"
        ),
      (err: unknown) =>
        err instanceof DomainError && err.code === "TENANT_MISMATCH"
    );
  });

  it("permite ao autor reabrir uma observação NOMEADA para DESCONHECIDO", () => {
    const obs = createObservation({
      id: "obs-5",
      tenantId: "tenant-sp",
      authorId: "user-autor",
      location: "SJC",
      observedAt: "2026-12-07T08:00:00Z",
      media: [fotoValida],
      initialSpecies: { scientificName: "Turdus rufiventris" },
      now: "2026-12-07T08:05:00Z",
    });

    const reaberta = reopenObservationIdentification(
      obs,
      { userId: "user-autor", tenantId: "tenant-sp" },
      "2026-12-07T10:00:00Z"
    );

    assert.equal(reaberta.identificationStatus, "DESCONHECIDO");
    assert.equal(reaberta.species, null);
  });
});