export interface GroupInfo {
  id: string;
  name: string;
  slug: string;
  description: string;
  observationCount: number;
}

export interface UserInfo {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface MediaItem {
  id: string;
  type: "FOTO" | "AUDIO";
  url: string;
  mimeType: string;
}

export interface ObservationItem {
  id: string;
  groupId: string | null;
  group?: {
    id: string;
    name: string;
    slug: string;
  } | null;
  authorId: string;
  location: string;
  notes: string;
  observedAt: string;
  media: MediaItem[];
  identificationStatus: "DESCONHECIDO" | "NOMEADO";
  species: {
    scientificName: string;
    commonName?: string;
    source: "AUTOR_MANUAL" | "SUGESTAO_ACEITA";
    acceptedSuggestionId?: string;
    identifiedAt: string;
  } | null;
  moderationStatus: string;
  createdAt: string;
}

export interface SuggestionItem {
  id: string;
  observationId: string;
  authorId: string;
  scientificName: string;
  commonName?: string;
  rationale: string;
  status: "PENDENTE" | "ACEITA";
  upvoterIds: string[];
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  type: "NOVA_SUGESTAO" | "SUGESTAO_ACEITA" | "CONTEUDO_OCULTO";
  referenceId: string;
  message: string;
  readAt: string | null;
  createdAt: string;
}

async function request<T>(
  url: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.message || "Erro ao comunicar com o servidor.");
  }

  return data as T;
}

export const api = {
  login(email: string, password: string) {
    return request<{ token: string; user: UserInfo }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  },

  me(token: string) {
    return request<{ user: UserInfo }>("/api/auth/me", {}, token);
  },

  listGroups(token: string) {
    return request<{ groups: GroupInfo[] }>("/api/groups", {}, token);
  },

  createGroup(
    token: string,
    payload: { name: string; slug?: string; description?: string }
  ) {
    return request<{ group: GroupInfo }>(
      "/api/groups",
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      token
    );
  },

  getGroupPage(
    token: string,
    slug: string,
    status?: "DESCONHECIDO" | "NOMEADO"
  ) {
    const query = status ? `?status=${status}` : "";
    return request<{ group: GroupInfo; observations: ObservationItem[] }>(
      `/api/groups/${slug}${query}`,
      {},
      token
    );
  },

  listObservations(token: string, status?: "DESCONHECIDO" | "NOMEADO") {
    const query = status ? `?status=${status}` : "";
    return request<{ observations: ObservationItem[] }>(
      `/api/observations${query}`,
      {},
      token
    );
  },

  createObservation(token: string, formData: FormData) {
    return request<{ observation: ObservationItem }>(
      "/api/observations",
      {
        method: "POST",
        body: formData,
      },
      token
    );
  },

  getObservationDetails(token: string, id: string) {
    return request<{
      observation: ObservationItem;
      rankedSuggestions: SuggestionItem[];
    }>(`/api/observations/${id}`, {}, token);
  },

  submitSuggestion(
    token: string,
    observationId: string,
    payload: { scientificName: string; commonName?: string; rationale: string }
  ) {
    return request<{ suggestion: SuggestionItem }>(
      `/api/observations/${observationId}/suggestions`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
      token
    );
  },

  toggleUpvote(token: string, suggestionId: string, hasVoted: boolean) {
    return request<{ suggestion: SuggestionItem }>(
      `/api/suggestions/${suggestionId}/upvote`,
      { method: hasVoted ? "DELETE" : "POST" },
      token
    );
  },

  acceptSuggestion(token: string, observationId: string, suggestionId: string) {
    return request<{ observation: ObservationItem }>(
      `/api/observations/${observationId}/accept-suggestion`,
      {
        method: "POST",
        body: JSON.stringify({ suggestionId }),
      },
      token
    );
  },

  identifyManually(
    token: string,
    observationId: string,
    payload: { scientificName: string; commonName?: string }
  ) {
    return request<{ observation: ObservationItem }>(
      `/api/observations/${observationId}/identify`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
      token
    );
  },

  reopenObservation(token: string, observationId: string) {
    return request<{ observation: ObservationItem }>(
      `/api/observations/${observationId}/reopen`,
      { method: "POST" },
      token
    );
  },

  reportContent(
    token: string,
    targetType: "OBSERVATION" | "SUGGESTION",
    targetId: string,
    reason: string
  ) {
    return request<{ outcome: { autoHidden: boolean } }>(
      "/api/reports",
      {
        method: "POST",
        body: JSON.stringify({ targetType, targetId, reason }),
      },
      token
    );
  },

  listNotifications(token: string) {
    return request<{ notifications: NotificationItem[] }>(
      "/api/notifications",
      {},
      token
    );
  },

  markNotificationRead(token: string, id: string) {
    return request<{ notification: NotificationItem }>(
      `/api/notifications/${id}/read`,
      { method: "PATCH" },
      token
    );
  },
};