import { auth } from "./auth";

// Troque pelo IPv4 do seu PC (rode `ipconfig` no PowerShell).
// Se for testar só no navegador do mesmo PC, pode usar "http://localhost:3000".
export const API_BASE_URL = "https://large-clocks-chew.loca.lt";

export function resolveMediaUrl(filePath) {
  if (!filePath) return null;

  if (
    filePath.startsWith("http://localhost:3000") ||
    filePath.startsWith("http://127.0.0.1:3000")
  ) {
    return filePath.replace(/^http:\/\/(localhost|127\.0\.0\.1):3000/, API_BASE_URL);
  }

  if (filePath.startsWith("http://") || filePath.startsWith("https://")) {
    return filePath;
  }

  const normalized = filePath.startsWith("/") ? filePath : `/uploads/${filePath}`;
  return `${API_BASE_URL}${normalized}`;
}

export async function apiRequest(endpoint, options = {}) {
  const { method = "GET", body = null, headers = {}, skipAuthRedirect = false } = options;

  const finalHeaders = { ...headers };
  finalHeaders["bypass-tunnel-reminder"] = "true";
  const token = auth.getToken();

  if (token) {
    finalHeaders["Authorization"] = `Bearer ${token}`;
  }

  let finalBody = body;
  const isFormData = body instanceof FormData;

  if (body && !isFormData && typeof body === "object") {
    finalHeaders["Content-Type"] = "application/json";
    finalBody = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers: finalHeaders,
      body: finalBody,
    });
  } catch {
    throw new Error(
      `Sem conexão com o servidor (${API_BASE_URL}). Verifique o Wi-Fi, o IP e se o backend está rodando.`
    );
  }

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401 && !skipAuthRedirect) {
      auth.logout();
    }

    const errorMessage =
      data?.error?.message ||
      data?.message ||
      (typeof data?.error === "string" ? data.error : null) ||
      (data ? JSON.stringify(data) : `Erro na requisição (${response.status})`);

    const error = new Error(errorMessage);
    error.status = response.status;
    error.code = data?.error?.code || data?.code || null;
    throw error;
  }

  return data;
}

/* =========================================================
 * Endpoints mapeados por entidade do Backend
 * ========================================================= */

export const authApi = {
  login: (email, senha) =>
    apiRequest("/auth/api/login", {
      method: "POST",
      body: { email, senha },
      skipAuthRedirect: true,
    }),
};

export const usuarioApi = {
  listarTodos: () => apiRequest("/api/usuario"),
  buscarPorId: (id) => apiRequest(`/api/usuario/${id}`),
  cadastrar: (payload) =>
    apiRequest("/api/usuario", {
      method: "POST",
      body: payload,
      skipAuthRedirect: true,
    }),
  atualizar: (id, payload) =>
    apiRequest(`/api/usuario/${id}`, {
      method: "PUT",
      body: payload,
    }),
};

export const obraApi = {
  listarTodas: () => apiRequest("/api/obras"),
  buscarPorId: (id) => apiRequest(`/api/obras/${id}`),
  criar: (payload) =>
    apiRequest("/api/obras", {
      method: "POST",
      body: payload,
    }),
  atualizar: (id, payload) =>
    apiRequest(`/api/obras/${id}`, {
      method: "PUT",
      body: payload,
    }),
  deletar: (id) =>
    apiRequest(`/api/obras/${id}`, {
      method: "DELETE",
    }),
};

export const generoApi = {
  listarTodos: () => apiRequest("/api/genero"),
  buscarPorId: (id) => apiRequest(`/api/genero/${id}`),
  criar: (nome) =>
    apiRequest("/api/genero", {
      method: "POST",
      body: { nome },
    }),
};

export const statusObraApi = {
  listarTodos: () => apiRequest("/api/status_obra"),
  listarPorUsuario: (idUsuario) => apiRequest(`/api/status_obra/usuario/${idUsuario}`),
  listarPorObra: (idObra) => apiRequest(`/api/status_obra/obra/${idObra}`),
  buscarPorIds: (idUsuario, idObra) =>
    apiRequest(`/api/status_obra/${idUsuario}/${idObra}`),
  criar: ({ id_usuario, id_obra, status, nota = null }) =>
    apiRequest("/api/status_obra", {
      method: "POST",
      body: { id_usuario, id_obra, status, nota },
    }),
  atualizar: (idUsuario, idObra, { status, nota }) =>
    apiRequest(`/api/status_obra/${idUsuario}/${idObra}`, {
      method: "PUT",
      body: { status, nota },
    }),
  deletar: (idUsuario, idObra) =>
    apiRequest(`/api/status_obra/${idUsuario}/${idObra}`, {
      method: "DELETE",
    }),
};

export const obraGeneroApi = {
  listarTodos: () => apiRequest("/api/obra_genero"),
  listarPorObra: (idObra) => apiRequest(`/api/obra_genero/obra/${idObra}`),
  listarPorGenero: (idGenero) => apiRequest(`/api/obra_genero/genero/${idGenero}`),
  vincular: (id_obra, id_genero) =>
    apiRequest("/api/obra_genero", {
      method: "POST",
      body: { id_obra, id_genero },
    }),
  desvincular: (idObra, idGenero) =>
    apiRequest(`/api/obra_genero/${idObra}/${idGenero}`, {
      method: "DELETE",
    }),
};