import { useEffect, useState, type FormEvent } from "react";
import {
  api,
  type GroupInfo,
  type NotificationItem,
  type ObservationItem,
  type SuggestionItem,
  type UserInfo,
} from "./api";

const SEED_ACCOUNTS = [
  { label: "Bernardo (Moderador)", email: "bernardo@birdsearch.local" },
  { label: "Clara", email: "clara@birdsearch.local" },
  { label: "Rafael", email: "rafael@birdsearch.local" },
  { label: "Lucas", email: "lucas@birdsearch.local" },
];

export function App() {
  const [token, setToken] = useState<string>(() => localStorage.getItem("bs_token") ?? "");
  const [user, setUser] = useState<UserInfo | null>(null);

  const [email, setEmail] = useState("bernardo@birdsearch.local");
  const [password, setPassword] = useState("bird1234");

  const [tab, setTab] = useState<"FEED" | "GROUPS" | "NEW" | "NOTIFICATIONS">("FEED");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "DESCONHECIDO" | "NOMEADO">("ALL");
  const [observations, setObservations] = useState<ObservationItem[]>([]);
  const [groups, setGroups] = useState<GroupInfo[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Página exclusiva de um Grupo (estilo Subreddit)
  const [activeGroup, setActiveGroup] = useState<GroupInfo | null>(null);
  const [groupObservations, setGroupObservations] = useState<ObservationItem[]>([]);

  // Detalhe de uma observação
  const [selectedObs, setSelectedObs] = useState<ObservationItem | null>(null);
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Formulário Nova Observação
  const [targetGroupId, setTargetGroupId] = useState<string>("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [newScientific, setNewScientific] = useState("");
  const [newCommon, setNewCommon] = useState("");
  const [files, setFiles] = useState<FileList | null>(null);

  // Formulário Novo Grupo
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupDesc, setNewGroupDesc] = useState("");

  // Formulário Sugestão / Identificação
  const [sugScientific, setSugScientific] = useState("");
  const [sugCommon, setSugCommon] = useState("");
  const [sugRationale, setSugRationale] = useState("");
  const [manualScientific, setManualScientific] = useState("");
  const [manualCommon, setManualCommon] = useState("");

  useEffect(() => {
    if (!token) return;
    api
      .me(token)
      .then((data) => {
        setUser(data.user);
      })
      .catch(() => {
        localStorage.removeItem("bs_token");
        setToken("");
      });
  }, [token]);

  useEffect(() => {
    if (!token || !user) return;
    loadGeneralFeed();
    loadGroups();
    loadNotifications();
    if (activeGroup) {
      openGroupPage(activeGroup.slug);
    }
  }, [token, user, statusFilter]);

  async function loadGeneralFeed() {
    try {
      const filter = statusFilter === "ALL" ? undefined : statusFilter;
      const res = await api.listObservations(token, filter);
      setObservations(res.observations);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar feed.");
    }
  }

  async function loadGroups() {
    try {
      const res = await api.listGroups(token);
      setGroups(res.groups);
    } catch {
      // silencioso
    }
  }

  async function loadNotifications() {
    try {
      const res = await api.listNotifications(token);
      setNotifications(res.notifications);
    } catch {
      // silencioso
    }
  }

  async function openGroupPage(slug: string) {
    setError(null);
    setSelectedObs(null);
    try {
      const filter = statusFilter === "ALL" ? undefined : statusFilter;
      const page = await api.getGroupPage(token, slug, filter);
      setActiveGroup(page.group);
      setGroupObservations(page.observations);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao abrir grupo.");
    }
  }

  async function handleCreateGroup(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await api.createGroup(token, {
        name: newGroupName,
        description: newGroupDesc,
      });
      setNewGroupName("");
      setNewGroupDesc("");
      setFeedback(`Grupo g/${res.group.slug} criado!`);
      await loadGroups();
      await openGroupPage(res.group.slug);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar grupo.");
    }
  }

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await api.login(email, password);
      localStorage.setItem("bs_token", res.token);
      setToken(res.token);
      setUser(res.user);
      setSelectedObs(null);
      setActiveGroup(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no login.");
    }
  }

  function handleLogout() {
    localStorage.removeItem("bs_token");
    setToken("");
    setUser(null);
    setSelectedObs(null);
    setActiveGroup(null);
  }

  async function openObservation(id: string) {
    setError(null);
    setFeedback(null);
    try {
      const details = await api.getObservationDetails(token, id);
      setSelectedObs(details.observation);
      setSuggestions(details.rankedSuggestions);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao abrir observação.");
    }
  }

  async function handleCreateObservation(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);

    const formData = new FormData();
    if (targetGroupId) formData.append("groupId", targetGroupId);
    formData.append("location", location);
    formData.append("notes", notes);
    formData.append("observedAt", new Date().toISOString());
    if (newScientific.trim()) formData.append("scientificName", newScientific.trim());
    if (newCommon.trim()) formData.append("commonName", newCommon.trim());
    if (files) {
      for (const file of Array.from(files)) {
        formData.append("files", file);
      }
    }

    try {
      const created = await api.createObservation(token, formData);
      setLocation("");
      setNotes("");
      setNewScientific("");
      setNewCommon("");
      setFiles(null);
      setFeedback("Observação publicada!");
      await loadGeneralFeed();
      await loadGroups();

      if (created.observation.group) {
        await openGroupPage(created.observation.group.slug);
      } else {
        setActiveGroup(null);
        setTab("FEED");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao publicar.");
    }
  }

  async function handleSubmitSuggestion(e: FormEvent) {
    e.preventDefault();
    if (!selectedObs) return;
    setError(null);
    try {
      await api.submitSuggestion(token, selectedObs.id, {
        scientificName: sugScientific,
        ...(sugCommon.trim() ? { commonName: sugCommon.trim() } : {}),
        rationale: sugRationale,
      });
      setSugScientific("");
      setSugCommon("");
      setSugRationale("");
      setFeedback("Sugestão enviada!");
      await openObservation(selectedObs.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao enviar sugestão.");
    }
  }

  async function handleVote(sug: SuggestionItem) {
    if (!selectedObs || !user) return;
    setError(null);
    try {
      const hasVoted = sug.upvoterIds.includes(user.id);
      await api.toggleUpvote(token, sug.id, hasVoted);
      await openObservation(selectedObs.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao votar.");
    }
  }

  async function handleAccept(suggestionId: string) {
    if (!selectedObs) return;
    setError(null);
    try {
      await api.acceptSuggestion(token, selectedObs.id, suggestionId);
      setFeedback("Identificação oficial definida!");
      await openObservation(selectedObs.id);
      await loadGeneralFeed();
      if (activeGroup) await openGroupPage(activeGroup.slug);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao aceitar sugestão.");
    }
  }

  async function handleManualIdentify(e: FormEvent) {
    e.preventDefault();
    if (!selectedObs) return;
    setError(null);
    try {
      await api.identifyManually(token, selectedObs.id, {
        scientificName: manualScientific,
        ...(manualCommon.trim() ? { commonName: manualCommon.trim() } : {}),
      });
      setManualScientific("");
      setManualCommon("");
      setFeedback("Espécie atualizada pelo autor.");
      await openObservation(selectedObs.id);
      await loadGeneralFeed();
      if (activeGroup) await openGroupPage(activeGroup.slug);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao identificar.");
    }
  }

  async function handleReopen() {
    if (!selectedObs) return;
    setError(null);
    try {
      await api.reopenObservation(token, selectedObs.id);
      setFeedback("Observação reaberta para novas sugestões.");
      await openObservation(selectedObs.id);
      await loadGeneralFeed();
      if (activeGroup) await openGroupPage(activeGroup.slug);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao reabrir.");
    }
  }

  async function handleReport(targetType: "OBSERVATION" | "SUGGESTION", targetId: string) {
    const reason = window.prompt("Informe o motivo da denúncia:");
    if (!reason) return;
    setError(null);
    try {
      const res = await api.reportContent(token, targetType, targetId, reason);
      setFeedback(
        res.outcome.autoHidden
          ? "Denúncia registrada. O conteúdo atingiu 3 denúncias e foi ocultado automaticamente."
          : "Denúncia registrada para moderação."
      );
      if (targetType === "OBSERVATION") {
        setSelectedObs(null);
        await loadGeneralFeed();
        if (activeGroup) await openGroupPage(activeGroup.slug);
      } else if (selectedObs) {
        await openObservation(selectedObs.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao denunciar.");
    }
  }

  async function handleReadNotification(id: string) {
    try {
      await api.markNotificationRead(token, id);
      await loadNotifications();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao marcar leitura.");
    }
  }

  function renderObservationCard(obs: ObservationItem) {
    return (
      <div key={obs.id} className="card">
        {obs.media[0]?.type === "FOTO" && (
          <img
            src={obs.media[0].url}
            alt={obs.location}
            className="media-preview"
          />
        )}
        <div style={{ marginTop: "0.75rem" }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span
              className={`badge ${
                obs.identificationStatus === "NOMEADO" ? "badge-named" : "badge-unknown"
              }`}
            >
              {obs.identificationStatus}
            </span>

            {obs.group ? (
              <button
                type="button"
                className="group-pill"
                onClick={() => openGroupPage(obs.group!.slug)}
              >
                g/{obs.group.slug}
              </button>
            ) : (
              <span className="group-pill group-pill-general">Feed Geral</span>
            )}
          </div>

          <h3 style={{ margin: "0.5rem 0 0.25rem" }}>
            {obs.species ? obs.species.scientificName : "Ave não identificada"}
          </h3>
          {obs.species?.commonName && (
            <p className="muted" style={{ margin: 0 }}>
              {obs.species.commonName}
            </p>
          )}
          <p className="muted">{obs.location}</p>
          <button
            className="primary"
            style={{ width: "100%" }}
            onClick={() => openObservation(obs.id)}
          >
            Abrir e Colaborar
          </button>
        </div>
      </div>
    );
  }

  if (!token || !user) {
    return (
      <div className="container" style={{ maxWidth: 460, marginTop: "4rem" }}>
        <div className="card">
          <h2>BirdSearch</h2>
          <p className="muted">Identificação colaborativa de aves</p>
          {error && <div className="error-banner">{error}</div>}
          <form onSubmit={handleLogin}>
            <label>E-mail</label>
            <input value={email} onChange={(e) => setEmail(e.target.value)} required />
            <label>Senha</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button type="submit" className="primary" style={{ width: "100%" }}>
              Entrar
            </button>
          </form>

          <hr style={{ margin: "1.25rem 0", border: "none", borderTop: "1px solid var(--border)" }} />
          <p className="muted" style={{ marginBottom: "0.5rem" }}>
            Contas iniciais (senha: <strong>bird1234</strong>):
          </p>
          <div className="row">
            {SEED_ACCOUNTS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => {
                  setEmail(acc.email);
                  setPassword("bird1234");
                }}
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const unreadCount = notifications.filter((n) => n.readAt === null).length;

  return (
    <>
      <header className="topbar">
        <div className="row">
          <h1
            style={{ cursor: "pointer" }}
            onClick={() => {
              setSelectedObs(null);
              setActiveGroup(null);
              setTab("FEED");
            }}
          >
            BirdSearch
          </h1>
        </div>
        <div className="row">
          <button
            onClick={() => {
              setSelectedObs(null);
              setActiveGroup(null);
              setTab("FEED");
            }}
          >
            Feed Geral
          </button>
          <button
            onClick={() => {
              setSelectedObs(null);
              setActiveGroup(null);
              setTab("GROUPS");
            }}
          >
            Grupos ({groups.length})
          </button>
          <button
            onClick={() => {
              setSelectedObs(null);
              setTargetGroupId(activeGroup ? activeGroup.id : "");
              setActiveGroup(null);
              setTab("NEW");
            }}
          >
            + Nova Observação
          </button>
          <button
            onClick={() => {
              setSelectedObs(null);
              setActiveGroup(null);
              setTab("NOTIFICATIONS");
            }}
          >
            Notificações ({unreadCount})
          </button>
          <span style={{ fontSize: "0.9rem" }}>{user.name}</span>
          <button onClick={handleLogout}>Sair</button>
        </div>
      </header>

      <main className="container">
        {error && <div className="error-banner">{error}</div>}
        {feedback && <div className="info-banner">{feedback}</div>}

        {selectedObs ? (
          <div className="card">
            <div className="row" style={{ justifyContent: "space-between", marginBottom: "1rem" }}>
              <button onClick={() => setSelectedObs(null)}>← Voltar</button>
              {selectedObs.authorId !== user.id && (
                <button
                  className="danger"
                  onClick={() => handleReport("OBSERVATION", selectedObs.id)}
                >
                  Denunciar Observação
                </button>
              )}
            </div>

            {selectedObs.media.map((m) =>
              m.type === "FOTO" ? (
                <img
                  key={m.id}
                  src={m.url}
                  alt={selectedObs.location}
                  style={{ width: "100%", maxHeight: 420, objectFit: "cover", borderRadius: 8 }}
                />
              ) : (
                <audio key={m.id} controls src={m.url} style={{ width: "100%", marginTop: 8 }} />
              )
            )}

            <div style={{ marginTop: "1rem" }}>
              <div className="row">
                <span
                  className={`badge ${
                    selectedObs.identificationStatus === "NOMEADO" ? "badge-named" : "badge-unknown"
                  }`}
                >
                  {selectedObs.identificationStatus}
                </span>
                {selectedObs.group ? (
                  <button
                    type="button"
                    className="group-pill"
                    onClick={() => openGroupPage(selectedObs.group!.slug)}
                  >
                    g/{selectedObs.group.slug} — {selectedObs.group.name}
                  </button>
                ) : (
                  <span className="group-pill group-pill-general">Feed Geral</span>
                )}
              </div>
              <h2>
                {selectedObs.species
                  ? `${selectedObs.species.scientificName}${
                      selectedObs.species.commonName ? ` (${selectedObs.species.commonName})` : ""
                    }`
                  : "Espécie aguardando identificação"}
              </h2>
              <p className="muted">Local: {selectedObs.location}</p>
              {selectedObs.notes && <p>{selectedObs.notes}</p>}
            </div>

            {selectedObs.authorId === user.id && (
              <div className="card" style={{ background: "#f9fbf9" }}>
                <h4>Controles do Autor</h4>
                {selectedObs.identificationStatus === "NOMEADO" && (
                  <button onClick={handleReopen} style={{ marginBottom: "0.75rem" }}>
                    Reabrir identificação (voltar para DESCONHECIDO)
                  </button>
                )}
                <form onSubmit={handleManualIdentify} className="row">
                  <input
                    placeholder="Nome científico manual (ex: Turdus rufiventris)"
                    value={manualScientific}
                    onChange={(e) => setManualScientific(e.target.value)}
                    required
                  />
                  <input
                    placeholder="Nome popular (opcional)"
                    value={manualCommon}
                    onChange={(e) => setManualCommon(e.target.value)}
                  />
                  <button type="submit" className="primary">
                    Salvar Identificação Manual
                  </button>
                </form>
              </div>
            )}

            <h3>Sugestões da Comunidade ({suggestions.length})</h3>
            {suggestions.length === 0 && (
              <p className="muted">Nenhuma sugestão enviada ainda.</p>
            )}

            {suggestions.map((sug) => {
              const hasVoted = sug.upvoterIds.includes(user.id);
              const isAuthorOfObs = selectedObs.authorId === user.id;
              const isAuthorOfSug = sug.authorId === user.id;

              return (
                <div key={sug.id} className="card">
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    <div>
                      <strong>{sug.scientificName}</strong>
                      {sug.commonName && <span> — {sug.commonName}</span>}
                      {sug.status === "ACEITA" && (
                        <span className="badge badge-accepted" style={{ marginLeft: 8 }}>
                          ACEITA
                        </span>
                      )}
                    </div>
                    <div className="row">
                      {!isAuthorOfSug && (
                        <button onClick={() => handleVote(sug)}>
                          {hasVoted ? "▲ Votado" : "△ Upvote"} ({sug.upvoterIds.length})
                        </button>
                      )}
                      {isAuthorOfSug && (
                        <span className="muted">Upvotes: {sug.upvoterIds.length}</span>
                      )}
                      {isAuthorOfObs && sug.status !== "ACEITA" && (
                        <button className="primary" onClick={() => handleAccept(sug.id)}>
                          Aceitar Sugestão
                        </button>
                      )}
                      {!isAuthorOfSug && (
                        <button
                          className="danger"
                          onClick={() => handleReport("SUGGESTION", sug.id)}
                        >
                          Denunciar
                        </button>
                      )}
                    </div>
                  </div>
                  <p style={{ marginBottom: 0 }}>{sug.rationale}</p>
                </div>
              );
            })}

            <div className="card">
              <h4>Propor Identificação</h4>
              <form onSubmit={handleSubmitSuggestion}>
                <label>Nome científico</label>
                <input
                  placeholder="Ex: Pitangus sulphuratus"
                  value={sugScientific}
                  onChange={(e) => setSugScientific(e.target.value)}
                  required
                />
                <label>Nome popular (opcional)</label>
                <input
                  placeholder="Ex: Bem-te-vi"
                  value={sugCommon}
                  onChange={(e) => setSugCommon(e.target.value)}
                />
                <label>Justificativa (plumagem, canto, habitat)</label>
                <textarea
                  rows={3}
                  value={sugRationale}
                  onChange={(e) => setSugRationale(e.target.value)}
                  required
                />
                <button type="submit" className="primary">
                  Enviar Sugestão
                </button>
              </form>
            </div>
          </div>
        ) : activeGroup ? (
          <>
            <div className="group-banner">
              <div className="row" style={{ justifyContent: "space-between" }}>
                <div>
                  <span style={{ opacity: 0.85, fontSize: "0.9rem" }}>
                    g/{activeGroup.slug}
                  </span>
                  <h2 style={{ margin: "0.25rem 0 0.5rem" }}>{activeGroup.name}</h2>
                  <p style={{ margin: 0, opacity: 0.92 }}>{activeGroup.description}</p>
                </div>
                <div className="row">
                  <button
                    onClick={() => {
                      setTargetGroupId(activeGroup.id);
                      setActiveGroup(null);
                      setTab("NEW");
                    }}
                  >
                    + Postar neste Grupo
                  </button>
                  <button
                    onClick={() => {
                      setActiveGroup(null);
                      setTab("FEED");
                    }}
                  >
                    ← Feed Geral
                  </button>
                </div>
              </div>
            </div>

            <div className="row" style={{ marginBottom: "1rem" }}>
              <button
                className={statusFilter === "ALL" ? "primary" : ""}
                onClick={() => setStatusFilter("ALL")}
              >
                Todas do Grupo
              </button>
              <button
                className={statusFilter === "DESCONHECIDO" ? "primary" : ""}
                onClick={() => setStatusFilter("DESCONHECIDO")}
              >
                Aguardando Identificação
              </button>
              <button
                className={statusFilter === "NOMEADO" ? "primary" : ""}
                onClick={() => setStatusFilter("NOMEADO")}
              >
                Identificadas
              </button>
            </div>

            {groupObservations.length === 0 ? (
              <div className="card">
                <p className="muted">Nenhuma observação publicada neste grupo ainda.</p>
              </div>
            ) : (
              <div className="grid-feed">
                {groupObservations.map(renderObservationCard)}
              </div>
            )}
          </>
        ) : tab === "GROUPS" ? (
          <>
            <h2>Grupos da Comunidade</h2>
            <div className="grid-feed" style={{ marginBottom: "1.5rem" }}>
              {groups.map((g) => (
                <div key={g.id} className="card">
                  <span className="group-pill">g/{g.slug}</span>
                  <h3 style={{ margin: "0.5rem 0 0.35rem" }}>{g.name}</h3>
                  <p className="muted">{g.description || "Sem descrição."}</p>
                  <p style={{ fontSize: "0.85rem" }}>
                    <strong>{g.observationCount}</strong> observações publicadas
                  </p>
                  <button
                    className="primary"
                    style={{ width: "100%" }}
                    onClick={() => openGroupPage(g.slug)}
                  >
                    Abrir Página do Grupo
                  </button>
                </div>
              ))}
            </div>

            <div className="card" style={{ maxWidth: 560 }}>
              <h3>Criar Novo Grupo</h3>
              <form onSubmit={handleCreateGroup}>
                <label>Nome do Grupo</label>
                <input
                  placeholder="Ex: Aves do Cerrado Paulista"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  required
                />
                <label>Descrição</label>
                <textarea
                  rows={2}
                  placeholder="Foco regional ou temático do grupo"
                  value={newGroupDesc}
                  onChange={(e) => setNewGroupDesc(e.target.value)}
                />
                <button type="submit" className="primary">
                  Criar Grupo
                </button>
              </form>
            </div>
          </>
        ) : tab === "NEW" ? (
          <div className="card" style={{ maxWidth: 620 }}>
            <h2>Registrar Novo Avistamento</h2>
            <form onSubmit={handleCreateObservation}>
              <label>Onde publicar?</label>
              <select
                value={targetGroupId}
                onChange={(e) => setTargetGroupId(e.target.value)}
              >
                <option value="">Feed Geral (Público para toda a comunidade)</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    Grupo: g/{g.slug} — {g.name}
                  </option>
                ))}
              </select>

              <label>Fotos ou Áudios (obrigatório)</label>
              <input
                type="file"
                accept="image/*,audio/*"
                multiple
                onChange={(e) => setFiles(e.target.files)}
                required
              />
              <label>Local do avistamento</label>
              <input
                placeholder="Ex: Parque Vicentina Aranha, SJC"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                required
              />
              <label>Notas de campo</label>
              <textarea
                rows={3}
                placeholder="Comportamento, horário, vegetação..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <label>Nome científico (deixe em branco se não souber)</label>
              <input
                placeholder="Opcional"
                value={newScientific}
                onChange={(e) => setNewScientific(e.target.value)}
              />
              <label>Nome popular (opcional)</label>
              <input
                placeholder="Opcional"
                value={newCommon}
                onChange={(e) => setNewCommon(e.target.value)}
              />
              <button type="submit" className="primary">
                Publicar Observação
              </button>
            </form>
          </div>
        ) : tab === "NOTIFICATIONS" ? (
          <div className="card">
            <h2>Notificações</h2>
            {notifications.length === 0 && (
              <p className="muted">Você ainda não recebeu notificações.</p>
            )}
            {notifications.map((n) => (
              <div
                key={n.id}
                className="card"
                style={{ opacity: n.readAt ? 0.65 : 1 }}
              >
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <div>
                    <strong>{n.type}</strong>
                    <p style={{ margin: "0.35rem 0 0" }}>{n.message}</p>
                  </div>
                  {!n.readAt && (
                    <button onClick={() => handleReadNotification(n.id)}>
                      Marcar como lida
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="row" style={{ marginBottom: "1rem" }}>
              <button
                className={statusFilter === "ALL" ? "primary" : ""}
                onClick={() => setStatusFilter("ALL")}
              >
                Todas (Feed Geral)
              </button>
              <button
                className={statusFilter === "DESCONHECIDO" ? "primary" : ""}
                onClick={() => setStatusFilter("DESCONHECIDO")}
              >
                Aguardando Identificação
              </button>
              <button
                className={statusFilter === "NOMEADO" ? "primary" : ""}
                onClick={() => setStatusFilter("NOMEADO")}
              >
                Identificadas
              </button>
            </div>

            <div className="grid-feed">
              {observations.map(renderObservationCard)}
            </div>
          </>
        )}
      </main>
    </>
  );
}