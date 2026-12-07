import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DomainError } from "../../src/domain/errors.ts";
import {
  acceptSuggestionOnObservation,
  createObservation,
} from "../../src/domain/observation.ts";
import {
  createSuggestion,
  getUpvoteCount,
  markSuggestionAccepted,
  rankSuggestionsByConsensus,
  removeUpvoteFromSuggestion,
  upvoteSuggestion,
} from "../../src/domain/suggestion.ts";
import type { Observation } from "../../src/domain/types.ts";

function criarObservacaoBase(): Observation {
  return createObservation({
    id: "obs-100",
    tenantId: "tenant-sp",
    authorId: "user-observador",
    location: "Parque Ribeirão Vermelho, SJC",
    observedAt: "2026-12-07T06:00:00Z",
    media: [
      {
        id: "m-1",
        type: "FOTO",
        url: "/uploads/ave.jpg",
        mimeType: "image/jpeg",
      },
    ],
    now: "2026-12-07T06:05:00Z",
  });
}

describe("Domínio de Sugestões e Consenso (BS-04)", () => {
  it("cria sugestão válida com status PENDENTE e zero upvotes", () => {
    const obs = criarObservacaoBase();

    const sug = createSuggestion({
      id: "sug-1",
      observation: obs,
      actor: { userId: "user-colaborador-1", tenantId: "tenant-sp" },
      scientificName: "Furnarius rufus",
      commonName: "João-de-barro",
      rationale: "Plumagem ferrugínea uniforme e bico fino alongado.",
      now: "2026-12-07T06:15:00Z",
    });

    assert.equal(sug.status, "PENDENTE");
    assert.equal(getUpvoteCount(sug), 0);
    assert.equal(sug.moderationStatus, "ATIVO");
  });

  it("bloqueia sugestão de outro tenant ou sem justificativa", () => {
    const obs = criarObservacaoBase();

    assert.throws(
      () =>
        createSuggestion({
          id: "sug-err-1",
          observation: obs,
          actor: { userId: "user-fora", tenantId: "tenant-rj" },
          scientificName: "Furnarius rufus",
          rationale: "Plumagem marrom.",
          now: "2026-12-07T06:15:00Z",
        }),
      (err: unknown) =>
        err instanceof DomainError && err.code === "TENANT_MISMATCH"
    );

    assert.throws(
      () =>
        createSuggestion({
          id: "sug-err-2",
          observation: obs,
          actor: { userId: "user-colaborador-1", tenantId: "tenant-sp" },
          scientificName: "Furnarius rufus",
          rationale: "   ",
          now: "2026-12-07T06:15:00Z",
        }),
      (err: unknown) =>
        err instanceof DomainError && err.code === "INVALID_RATIONALE"
    );
  });

  it("permite upvote único por colaborador e bloqueia autovoto ou voto duplicado", () => {
    const obs = criarObservacaoBase();
    const sug = createSuggestion({
      id: "sug-2",
      observation: obs,
      actor: { userId: "user-autor-sug", tenantId: "tenant-sp" },
      scientificName: "Pitangus sulphuratus",
      commonName: "Bem-te-vi",
      rationale: "Faixa superciliar branca marcante e ventre amarelo.",
      now: "2026-12-07T06:20:00Z",
    });

    assert.throws(
      () =>
        upvoteSuggestion(
          sug,
          { userId: "user-autor-sug", tenantId: "tenant-sp" },
          "2026-12-07T06:21:00Z"
        ),
      (err: unknown) =>
        err instanceof DomainError && err.code === "SELF_VOTE_FORBIDDEN"
    );

    const comUmVoto = upvoteSuggestion(
      sug,
      { userId: "user-votante-1", tenantId: "tenant-sp" },
      "2026-12-07T06:22:00Z"
    );
    assert.equal(getUpvoteCount(comUmVoto), 1);

    assert.throws(
      () =>
        upvoteSuggestion(
          comUmVoto,
          { userId: "user-votante-1", tenantId: "tenant-sp" },
          "2026-12-07T06:23:00Z"
        ),
      (err: unknown) =>
        err instanceof DomainError && err.code === "DUPLICATE_VOTE"
    );

    const semVoto = removeUpvoteFromSuggestion(
      comUmVoto,
      { userId: "user-votante-1", tenantId: "tenant-sp" },
      "2026-12-07T06:24:00Z"
    );
    assert.equal(getUpvoteCount(semVoto), 0);
  });

  it("ordena sugestões por consenso (ACEITA primeiro, depois maior número de upvotes)", () => {
    const obs = criarObservacaoBase();

    const sugA = createSuggestion({
      id: "sug-a",
      observation: obs,
      actor: { userId: "u-1", tenantId: "tenant-sp" },
      scientificName: "Myiozetetes similis",
      commonName: "Bentevizinho-de-penacho-vermelho",
      rationale: "Bico mais curto que Pitangus.",
      now: "2026-12-07T06:10:00Z",
    });

    let sugB = createSuggestion({
      id: "sug-b",
      observation: obs,
      actor: { userId: "u-2", tenantId: "tenant-sp" },
      scientificName: "Pitangus sulphuratus",
      commonName: "Bem-te-vi",
      rationale: "Bico longo e robusto.",
      now: "2026-12-07T06:12:00Z",
    });
    sugB = upvoteSuggestion(
      sugB,
      { userId: "u-3", tenantId: "tenant-sp" },
      "2026-12-07T06:13:00Z"
    );
    sugB = upvoteSuggestion(
      sugB,
      { userId: "u-4", tenantId: "tenant-sp" },
      "2026-12-07T06:14:00Z"
    );

    const rankingAntes = rankSuggestionsByConsensus([sugA, sugB]);
    assert.deepEqual(
      rankingAntes.map((s) => s.id),
      ["sug-b", "sug-a"]
    );

    const sugAAceita = markSuggestionAccepted(sugA, "2026-12-07T06:30:00Z");
    const obsNomeada = acceptSuggestionOnObservation(
      obs,
      { userId: "user-observador", tenantId: "tenant-sp" },
      sugAAceita,
      "2026-12-07T06:30:00Z"
    );

    const rankingDepois = rankSuggestionsByConsensus([sugAAceita, sugB]);
    assert.deepEqual(
      rankingDepois.map((s) => s.id),
      ["sug-a", "sug-b"]
    );
    assert.equal(obsNomeada.identificationStatus, "NOMEADO");
    assert.equal(obsNomeada.species?.acceptedSuggestionId, "sug-a");
  });
});