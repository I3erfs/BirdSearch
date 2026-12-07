import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DomainError } from "../../src/domain/errors.ts";
import { createObservation } from "../../src/domain/observation.ts";
import {
  createSuggestion,
  markSuggestionAccepted,
  rankSuggestionsByConsensus,
  upvoteSuggestion,
} from "../../src/domain/suggestion.ts";

describe("Domínio de Sugestões e Consenso", () => {
  const baseObs = createObservation({
    id: "obs-1",
    authorId: "user-autor",
    location: "SJC",
    observedAt: "2026-12-07T06:00:00Z",
    media: [{ id: "m-1", type: "FOTO", url: "/foto.jpg", mimeType: "image/jpeg" }],
    now: "2026-12-07T06:05:00Z",
  });

  it("permite upvote único por colaborador e bloqueia autovoto", () => {
    const sug = createSuggestion({
      id: "sug-1",
      observation: baseObs,
      actor: { userId: "user-1" },
      scientificName: "Turdus rufiventris",
      rationale: "Ventre alaranjado característico",
      now: "2026-12-07T06:10:00Z",
    });

    assert.throws(
      () => upvoteSuggestion(sug, { userId: "user-1" }, "2026-12-07T06:11:00Z"),
      (err: unknown) =>
        err instanceof DomainError && err.code === "SELF_VOTE_FORBIDDEN"
    );

    const voted = upvoteSuggestion(
      sug,
      { userId: "user-2" },
      "2026-12-07T06:12:00Z"
    );
    assert.equal(voted.upvoterIds.length, 1);

    assert.throws(
      () => upvoteSuggestion(voted, { userId: "user-2" }, "2026-12-07T06:13:00Z"),
      (err: unknown) =>
        err instanceof DomainError && err.code === "DUPLICATE_VOTE"
    );
  });

  it("ordena sugestões por consenso (ACEITA primeiro, depois maior número de upvotes)", () => {
    const s1 = createSuggestion({
      id: "sug-1",
      observation: baseObs,
      actor: { userId: "user-1" },
      scientificName: "Espécie A",
      rationale: "Justificativa A",
      now: "2026-12-07T06:10:00Z",
    });
    const s2 = upvoteSuggestion(
      createSuggestion({
        id: "sug-2",
        observation: baseObs,
        actor: { userId: "user-2" },
        scientificName: "Espécie B",
        rationale: "Justificativa B",
        now: "2026-12-07T06:11:00Z",
      }),
      { userId: "user-3" },
      "2026-12-07T06:12:00Z"
    );

    const ranked = rankSuggestionsByConsensus([
      s2,
      markSuggestionAccepted(s1, "2026-12-07T06:15:00Z"),
    ]);
    assert.equal(ranked[0]?.id, "sug-1");
    assert.equal(ranked[1]?.id, "sug-2");
  });
});