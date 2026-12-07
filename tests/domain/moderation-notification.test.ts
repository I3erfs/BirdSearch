import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DomainError } from "../../src/domain/errors.ts";
import {
  createReport,
  evaluateModerationStatus,
  resolveModerationReview,
} from "../../src/domain/moderation.ts";
import {
  markNotificationAsRead,
  notifyContentAutoHidden,
  notifySuggestionAccepted,
  notifySuggestionCreated,
} from "../../src/domain/notification.ts";
import { createObservation } from "../../src/domain/observation.ts";
import { createSuggestion } from "../../src/domain/suggestion.ts";
import type { Observation, ReportRecord } from "../../src/domain/types.ts";

function criarObservacaoExemplo(): Observation {
  return createObservation({
    id: "obs-200",
    tenantId: "tenant-sp",
    authorId: "user-autor",
    location: "Parque da Cidade, SJC",
    observedAt: "2026-12-07T07:00:00Z",
    media: [
      {
        id: "m-200",
        type: "FOTO",
        url: "/uploads/ave-200.jpg",
        mimeType: "image/jpeg",
      },
    ],
    now: "2026-12-07T07:05:00Z",
  });
}

describe("Domínio de Moderação e Notificações (BS-05)", () => {
  it("bloqueia autodenúncia, denúncia duplicada e denúncia de outro tenant", () => {
    const obs = criarObservacaoExemplo();

    assert.throws(
      () =>
        createReport({
          id: "rep-self",
          targetType: "OBSERVATION",
          target: obs,
          actor: { userId: "user-autor", tenantId: "tenant-sp" },
          reason: "Teste",
          existingReports: [],
          now: "2026-12-07T07:10:00Z",
        }),
      (err: unknown) =>
        err instanceof DomainError && err.code === "SELF_REPORT_FORBIDDEN"
    );

    assert.throws(
      () =>
        createReport({
          id: "rep-tenant",
          targetType: "OBSERVATION",
          target: obs,
          actor: { userId: "user-fora", tenantId: "tenant-mg" },
          reason: "Spam",
          existingReports: [],
          now: "2026-12-07T07:10:00Z",
        }),
      (err: unknown) =>
        err instanceof DomainError && err.code === "TENANT_MISMATCH"
    );

    const primeira = createReport({
      id: "rep-1",
      targetType: "OBSERVATION",
      target: obs,
      actor: { userId: "user-1", tenantId: "tenant-sp" },
      reason: "Foto desfocada sem ave visível",
      existingReports: [],
      now: "2026-12-07T07:11:00Z",
    });

    assert.throws(
      () =>
        createReport({
          id: "rep-dup",
          targetType: "OBSERVATION",
          target: obs,
          actor: { userId: "user-1", tenantId: "tenant-sp" },
          reason: "Insistindo na denúncia",
          existingReports: [primeira],
          now: "2026-12-07T07:12:00Z",
        }),
      (err: unknown) =>
        err instanceof DomainError && err.code === "DUPLICATE_REPORT"
    );
  });

  it("oculta automaticamente o conteúdo ao atingir 3 denúncias únicas e permite revisão do moderador", () => {
    const obs = criarObservacaoExemplo();
    const denuncias: ReportRecord[] = [];

    for (const [index, userId] of ["u-1", "u-2", "u-3"].entries()) {
      const report = createReport({
        id: `rep-${index + 1}`,
        targetType: "OBSERVATION",
        target: obs,
        actor: { userId, tenantId: "tenant-sp" },
        reason: "Conteúdo fora de escopo",
        existingReports: denuncias,
        now: `2026-12-07T07:1${index}:00Z`,
      });
      denuncias.push(report);
    }

    const antesDoLimite = evaluateModerationStatus(obs.moderationStatus, 2);
    assert.equal(antesDoLimite.moderationStatus, "ATIVO");
    assert.equal(antesDoLimite.autoHidden, false);

    const noLimite = evaluateModerationStatus(
      obs.moderationStatus,
      denuncias.length
    );
    assert.equal(noLimite.moderationStatus, "OCULTO_POR_DENUNCIA");
    assert.equal(noLimite.autoHidden, true);

    assert.equal(
      resolveModerationReview(noLimite.moderationStatus, "RESTAURAR"),
      "ATIVO"
    );
    assert.equal(
      resolveModerationReview(noLimite.moderationStatus, "REMOVER"),
      "REMOVIDO"
    );
  });

  it("gera notificações de sugestão criada, sugestão aceita, conteúdo oculto e marca leitura", () => {
    const obs = criarObservacaoExemplo();
    const sug = createSuggestion({
      id: "sug-200",
      observation: obs,
      actor: { userId: "user-colaborador", tenantId: "tenant-sp" },
      scientificName: "Thraupis sayaca",
      commonName: "Sanhaçu-cinzento",
      rationale: "Plumagem cinza-azulada característica.",
      now: "2026-12-07T07:20:00Z",
    });

    const notifCriada = notifySuggestionCreated({
      id: "notif-1",
      observation: obs,
      suggestion: sug,
      now: "2026-12-07T07:20:00Z",
    });
    assert.ok(notifCriada);
    assert.equal(notifCriada.recipientId, "user-autor");
    assert.equal(notifCriada.readAt, null);

    assert.throws(
      () =>
        markNotificationAsRead(
          notifCriada,
          { userId: "outro-user", tenantId: "tenant-sp" },
          "2026-12-07T07:25:00Z"
        ),
      (err: unknown) =>
        err instanceof DomainError && err.code === "FORBIDDEN_RECIPIENT_ONLY"
    );

    const lida = markNotificationAsRead(
      notifCriada,
      { userId: "user-autor", tenantId: "tenant-sp" },
      "2026-12-07T07:25:00Z"
    );
    assert.equal(lida.readAt, "2026-12-07T07:25:00Z");

    const notifAceita = notifySuggestionAccepted({
      id: "notif-2",
      observation: obs,
      suggestion: sug,
      now: "2026-12-07T07:30:00Z",
    });
    assert.ok(notifAceita);
    assert.equal(notifAceita.recipientId, "user-colaborador");

    const notifOculta = notifyContentAutoHidden({
      id: "notif-3",
      tenantId: "tenant-sp",
      recipientId: "user-autor",
      targetType: "OBSERVATION",
      targetId: obs.id,
      now: "2026-12-07T07:40:00Z",
    });
    assert.equal(notifOculta.type, "CONTEUDO_OCULTO");
  });
});