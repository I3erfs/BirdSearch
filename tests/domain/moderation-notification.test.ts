import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { DomainError } from "../../src/domain/errors.ts";
import {
  applyModeratorDecision,
  createReport,
  evaluateModerationStatus,
} from "../../src/domain/moderation.ts";
import {
  markNotificationAsRead,
  notifyContentAutoHidden,
} from "../../src/domain/notification.ts";

describe("Domínio de Moderação e Notificações", () => {
  it("bloqueia autodenúncia e denúncia duplicada", () => {
    const target = {
      id: "obs-1",
      authorId: "user-autor",
      moderationStatus: "ATIVO" as const,
    };

    assert.throws(
      () =>
        createReport({
          id: "rep-1",
          targetType: "OBSERVATION",
          target,
          actor: { userId: "user-autor" },
          reason: "Teste",
          existingReports: [],
          now: "2026-12-07T07:00:00Z",
        }),
      (err: unknown) =>
        err instanceof DomainError && err.code === "SELF_REPORT_FORBIDDEN"
    );

    const r1 = createReport({
      id: "rep-1",
      targetType: "OBSERVATION",
      target,
      actor: { userId: "user-2" },
      reason: "Spam",
      existingReports: [],
      now: "2026-12-07T07:00:00Z",
    });

    assert.throws(
      () =>
        createReport({
          id: "rep-2",
          targetType: "OBSERVATION",
          target,
          actor: { userId: "user-2" },
          reason: "Spam de novo",
          existingReports: [r1],
          now: "2026-12-07T07:01:00Z",
        }),
      (err: unknown) =>
        err instanceof DomainError && err.code === "DUPLICATE_REPORT"
    );
  });

  it("oculta automaticamente ao atingir 3 denúncias e notifica o autor", () => {
    const outcome = evaluateModerationStatus("ATIVO", 3);
    assert.equal(outcome.autoHidden, true);
    assert.equal(outcome.moderationStatus, "OCULTO_POR_DENUNCIA");
    assert.equal(
      applyModeratorDecision(outcome.moderationStatus, "RESTAURAR"),
      "RESTAURADO"
    );

    const notif = notifyContentAutoHidden({
      id: "n-1",
      recipientId: "user-autor",
      targetType: "OBSERVATION",
      targetId: "obs-1",
      now: "2026-12-07T07:05:00Z",
    });
    const read = markNotificationAsRead(
      notif,
      { userId: "user-autor" },
      "2026-12-07T07:10:00Z"
    );
    assert.equal(read.readAt, "2026-12-07T07:10:00Z");
  });
});