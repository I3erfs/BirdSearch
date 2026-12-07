import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DomainError } from "../../src/domain/errors.ts";
import {
  acceptSuggestionOnObservation,
  createObservation,
  reopenObservationIdentification,
} from "../../src/domain/observation.ts";
import type { Suggestion } from "../../src/domain/types.ts";

describe("Domínio de Observação", () => {
  it("cria observação no Feed Geral (groupId null) com status DESCONHECIDO", () => {
    const obs = createObservation({
      id: "obs-1",
      authorId: "user-1",
      location: "Parque Vicentina Aranha, SJC",
      observedAt: "2026-12-07T06:00:00Z",
      media: [{ id: "m-1", type: "FOTO", url: "/foto.jpg", mimeType: "image/jpeg" }],
      now: "2026-12-07T06:05:00Z",
    });

    assert.equal(obs.groupId, null);
    assert.equal(obs.identificationStatus, "DESCONHECIDO");
    assert.equal(obs.species, null);
  });

  it("cria observação já NOMEADA dentro de um Grupo específico", () => {
    const obs = createObservation({
      id: "obs-2",
      groupId: "group-vale",
      authorId: "user-1",
      location: "Banhado, SJC",
      observedAt: "2026-12-07T06:00:00Z",
      media: [{ id: "m-1", type: "FOTO", url: "/foto.jpg", mimeType: "image/jpeg" }],
      initialSpecies: { scientificName: "Furnarius rufus", commonName: "João-de-barro" },
      now: "2026-12-07T06:05:00Z",
    });

    assert.equal(obs.groupId, "group-vale");
    assert.equal(obs.identificationStatus, "NOMEADO");
    assert.equal(obs.species?.scientificName, "Furnarius rufus");
  });

  it("rejeita criação sem mídia ou com MIME incompatível", () => {
    assert.throws(
      () =>
        createObservation({
          id: "obs-3",
          authorId: "user-1",
          location: "SJC",
          observedAt: "2026-12-07T06:00:00Z",
          media: [],
          now: "2026-12-07T06:05:00Z",
        }),
      (err: unknown) => err instanceof DomainError && err.code === "INVALID_MEDIA"
    );
  });

  it("permite ao autor aceitar sugestão e reabrir para DESCONHECIDO", () => {
    const obs = createObservation({
      id: "obs-4",
      authorId: "user-1",
      location: "SJC",
      observedAt: "2026-12-07T06:00:00Z",
      media: [{ id: "m-1", type: "FOTO", url: "/foto.jpg", mimeType: "image/jpeg" }],
      now: "2026-12-07T06:05:00Z",
    });

    const suggestion: Suggestion = {
      id: "sug-1",
      observationId: "obs-4",
      authorId: "user-2",
      scientificName: "Pitangus sulphuratus",
      commonName: "Bem-te-vi",
      rationale: "Faixa branca acima dos olhos",
      status: "PENDENTE",
      upvoterIds: [],
      moderationStatus: "ATIVO",
      createdAt: "2026-12-07T06:10:00Z",
      updatedAt: "2026-12-07T06:10:00Z",
    };

    assert.throws(
      () =>
        acceptSuggestionOnObservation(
          obs,
          { userId: "user-2" },
          suggestion,
          "2026-12-07T06:15:00Z"
        ),
      (err: unknown) =>
        err instanceof DomainError && err.code === "FORBIDDEN_AUTHOR_ONLY"
    );

    const named = acceptSuggestionOnObservation(
      obs,
      { userId: "user-1" },
      suggestion,
      "2026-12-07T06:15:00Z"
    );
    assert.equal(named.identificationStatus, "NOMEADO");

    const reopened = reopenObservationIdentification(
      named,
      { userId: "user-1" },
      "2026-12-07T06:20:00Z"
    );
    assert.equal(reopened.identificationStatus, "DESCONHECIDO");
  });
});