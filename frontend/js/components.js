import { auth } from "./auth.js";
import { resolveMediaUrl } from "./api.js";

export function showToast(message, type = "info") {
  let container = document.querySelector(".toast-container");
  if (!container) {
    container = document.createElement("div");
    container.className = "toast-container";
    document.body.appendChild(container);
  }

  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(8px)";
    toast.style.transition = "all 0.2s ease";
    setTimeout(() => toast.remove(), 220);
  }, 3000);
}

export function renderNavbar(activePage = "home") {
  const header = document.getElementById("navbar-root");
  if (!header) return;

  const isLogged = auth.isAuthenticated();
  const user = auth.getUser();
  const inicial = (user?.nome || "C").charAt(0).toUpperCase();

  header.className = "navbar";
  header.innerHTML = `
    <div class="container navbar-inner">
      <a href="./index.html" class="brand">SEE<span>nema</span></a>

      <nav class="nav-links">
        <a href="./index.html" class="nav-link ${activePage === "home" ? "active" : ""}">
          Catálogo
        </a>
        ${
          isLogged
            ? `
              <a href="./perfil.html" class="nav-link ${activePage === "perfil" ? "active" : ""}">
                Minha Sala
              </a>
              <div class="nav-user">
                <span class="nav-avatar">${inicial}</span>
                <span class="nav-username">${user.nome.split(" ")[0]}</span>
              </div>
              <button type="button" id="btn-logout" class="btn btn-ghost">Sair</button>
            `
            : `
              <a href="./login.html" class="btn btn-primary">Entrar / Criar Conta</a>
            `
        }
      </nav>
    </div>
  `;

  const btnLogout = document.getElementById("btn-logout");
  if (btnLogout) {
    btnLogout.addEventListener("click", () => auth.logout(true));
  }
}

function getStatusClass(status) {
  if (!status) return "";
  const normalizado = status.toLowerCase();
  if (normalizado === "assistido") return "status-assistido";
  if (normalizado.includes("assistindo")) return "status-assistindo";
  return "status-quero";
}

export function renderEstrelas(idObra, notaAtual = null, interativo = true) {
  const nota = notaAtual !== null && notaAtual !== undefined ? Number(notaAtual) : 0;

  let html = `<div class="star-rating" data-id-obra="${idObra}" title="${
    interativo ? "Clique para avaliar (1 a 5 estrelas)" : "Sua avaliação"
  }">`;

  for (let i = 1; i <= 5; i++) {
    const ativa = i <= nota ? "active" : "";
    html += `
      <button
        type="button"
        class="star-btn ${ativa}"
        data-action="rate"
        data-id-obra="${idObra}"
        data-star="${i}"
        ${interativo ? "" : "disabled"}
        aria-label="Dar ${i} estrela(s)"
      >★</button>
    `;
  }

  html += `</div>`;
  return html;
}

export function renderCardObra(obra, isLogged = auth.isAuthenticated()) {
  const posterUrl = resolveMediaUrl(obra.posterPath);
  const statusAtual = obra.meuStatus?.status || "";
  const notaAtual = obra.meuStatus?.nota ?? null;

  const generosHtml =
    obra.generos.length > 0
      ? obra.generos
          .slice(0, 3)
          .map((g) => `<span class="genre-pill">${g.nome}</span>`)
          .join("")
      : `<span class="genre-pill">Geral</span>`;

  return `
    <article class="obra-card" data-card-id="${obra.id_obra}">
      <a href="./obra.html?id=${obra.id_obra}" class="obra-poster-wrap">
        <img src="${posterUrl}" alt="Pôster de ${obra.titulo}" loading="lazy" />
        ${
          statusAtual
            ? `<span class="status-badge ${getStatusClass(statusAtual)}">${statusAtual}</span>`
            : ""
        }
      </a>

      <div class="obra-body">
        <div class="obra-meta">
          <a href="./obra.html?id=${obra.id_obra}" class="obra-title" title="${obra.titulo}">
            ${obra.titulo}
          </a>
          ${obra.ano ? `<span class="obra-year">${obra.ano}</span>` : ""}
        </div>

        <div class="obra-genres">${generosHtml}</div>

        ${
          isLogged
            ? `
              <div class="obra-controls">
                ${renderEstrelas(obra.id_obra, notaAtual, true)}

                <select
                  class="status-select"
                  data-action="status"
                  data-id-obra="${obra.id_obra}"
                  aria-label="Status de ${obra.titulo}"
                >
                  <option value="" ${!statusAtual ? "selected" : ""}>+ Minha Lista</option>
                  <option value="Quero assistir" ${statusAtual === "Quero assistir" ? "selected" : ""}>
                    Quero assistir
                  </option>
                  <option value="Assistindo" ${statusAtual === "Assistindo" ? "selected" : ""}>
                    Assistindo
                  </option>
                  <option value="Assistido" ${statusAtual === "Assistido" ? "selected" : ""}>
                    Assistido
                  </option>
                  <option value="Reassistindo" ${statusAtual === "Reassistindo" ? "selected" : ""}>
                    Reassistindo
                  </option>
                  ${
                    statusAtual
                      ? `<option value="__remover__">✕ Remover da lista</option>`
                      : ""
                  }
                </select>
              </div>
            `
            : `
              <div class="obra-guest-hint">
                <a href="./login.html">Entre para avaliar e salvar</a>
              </div>
            `
        }
      </div>
    </article>
  `;
}