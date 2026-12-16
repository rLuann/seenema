import { auth } from "../auth.js";
import { store } from "../store.js";
import { renderNavbar, renderCardObra, showToast } from "../components.js";

const isLogged = auth.isAuthenticated();
let abaAtiva = "todas";

renderNavbar("perfil");

async function init() {
  const root = document.getElementById("estatisticas-root");

  if (!isLogged) {
    root.innerHTML = `
      <div class="empty-state">
        <h3>Você não está conectado</h3>
        <p style="margin: 0.5rem 0 1.2rem;">
          Entre na sua conta para acompanhar suas estatísticas, notas e obras salvas.
        </p>
        <a href="./login.html" class="btn btn-primary">Entrar na Conta</a>
      </div>
    `;
    return;
  }

  try {
    await store.hydrate();
    renderPagina();
  } catch (err) {
    root.innerHTML = `
      <div class="empty-state">
        <h3>Erro ao carregar estatísticas</h3>
        <p style="margin-top: 0.5rem;">${err.message}</p>
      </div>
    `;
  }
}

function calcularEstatisticas(obras) {
  const naLista = obras.filter((o) => Boolean(o.meuStatus));
  const assistidas = naLista.filter((o) => o.meuStatus.status === "Assistido");
  const emAndamento = naLista.filter(
    (o) => o.meuStatus.status === "Assistindo" || o.meuStatus.status === "Reassistindo"
  );
  const naFila = naLista.filter((o) => o.meuStatus.status === "Quero assistir");

  const avaliadas = naLista.filter(
    (o) =>
      o.meuStatus?.nota !== null &&
      o.meuStatus?.nota !== undefined &&
      Number(o.meuStatus.nota) > 0
  );

  const mediaNotas =
    avaliadas.length > 0
      ? (
          avaliadas.reduce((acc, o) => acc + Number(o.meuStatus.nota), 0) / avaliadas.length
        ).toFixed(1)
      : null;

  // Distribuição de estrelas (5 até 1)
  const contagemEstrelas = [5, 4, 3, 2, 1].map((estrela) => {
    const qtd = avaliadas.filter((o) => Number(o.meuStatus.nota) === estrela).length;
    return { estrela, qtd };
  });

  // Top gêneros nas obras da lista do usuário
  const mapaGeneros = new Map();
  for (const obra of naLista) {
    for (const g of obra.generos || []) {
      const nome = g.nome || g.nome_genero;
      if (!nome) continue;
      mapaGeneros.set(nome, (mapaGeneros.get(nome) || 0) + 1);
    }
  }

  const topGeneros = Array.from(mapaGeneros.entries())
    .map(([nome, qtd]) => ({ nome, qtd }))
    .sort((a, b) => b.qtd - a.qtd)
    .slice(0, 5);

  return {
    naLista,
    totalLista: naLista.length,
    assistidas: assistidas.length,
    emAndamento: emAndamento.length,
    naFila: naFila.length,
    totalAvaliadas: avaliadas.length,
    mediaNotas,
    contagemEstrelas,
    topGeneros,
  };
}

function filtrarObrasPorAba(naLista) {
  switch (abaAtiva) {
    case "assistidas":
      return naLista.filter((o) => o.meuStatus.status === "Assistido");
    case "andamento":
      return naLista.filter(
        (o) => o.meuStatus.status === "Assistindo" || o.meuStatus.status === "Reassistindo"
      );
    case "fila":
      return naLista.filter((o) => o.meuStatus.status === "Quero assistir");
    case "favoritas":
      return naLista.filter((o) => Number(o.meuStatus.nota) === 5);
    default:
      return naLista;
  }
}

function renderPagina() {
  const root = document.getElementById("estatisticas-root");
  const obras = store.getObrasEnriquecidas();
  const stats = calcularEstatisticas(obras);
  const obrasFiltradas = filtrarObrasPorAba(stats.naLista);

  const maxEstrela = Math.max(1, ...stats.contagemEstrelas.map((e) => e.qtd));
  const maxGenero = Math.max(1, ...stats.topGeneros.map((g) => g.qtd));

  const barrasEstrelasHtml = stats.contagemEstrelas
    .map(({ estrela, qtd }) => {
      const pct = Math.round((qtd / maxEstrela) * 100);
      return `
        <div class="bar-row">
          <span class="bar-row-label">${estrela} ${estrela === 1 ? "estrela" : "estrelas"}</span>
          <div class="bar-track">
            <div class="bar-fill gold" style="width: ${pct}%;"></div>
          </div>
          <span class="bar-count">${qtd}</span>
        </div>
      `;
    })
    .join("");

  const barrasGenerosHtml =
    stats.topGeneros.length > 0
      ? stats.topGeneros
          .map(({ nome, qtd }) => {
            const pct = Math.round((qtd / maxGenero) * 100);
            return `
              <div class="bar-row">
                <span class="bar-row-label" title="${nome}">${nome}</span>
                <div class="bar-track">
                  <div class="bar-fill" style="width: ${pct}%;"></div>
                </div>
                <span class="bar-count">${qtd}</span>
              </div>
            `;
          })
          .join("")
      : `<p style="color: var(--texto-mudo); font-size: 0.88rem; margin: 0;">
          Adicione obras com gêneros à sua lista para ver seus favoritos aqui.
        </p>`;

  const abas = [
    { id: "todas", label: `Todas (${stats.totalLista})` },
    { id: "assistidas", label: `Assistidas (${stats.assistidas})` },
    { id: "andamento", label: `Em Andamento (${stats.emAndamento})` },
    { id: "fila", label: `Na Fila (${stats.naFila})` },
    { id: "favoritas", label: "Favoritas 5★" },
  ];

  root.innerHTML = `
    <div class="stats-header">
      <div>
        <h1>Painel de Estatísticas</h1>
        <p>Resumo das suas sessões, avaliações e gêneros mais presentes na sua lista.</p>
      </div>
      <a href="./index.html" class="btn btn-secondary">← Voltar ao Catálogo</a>
    </div>

    <div class="stats-grid">
      <div class="stat-card">
        <span class="stat-value">${stats.totalLista}</span>
        <span class="stat-label">Total na Lista</span>
      </div>
      <div class="stat-card">
        <span class="stat-value">${stats.assistidas}</span>
        <span class="stat-label">Assistidas</span>
      </div>
      <div class="stat-card">
        <span class="stat-value">${stats.emAndamento}</span>
        <span class="stat-label">Em Andamento</span>
      </div>
      <div class="stat-card">
        <span class="stat-value">${stats.naFila}</span>
        <span class="stat-label">Na Fila</span>
      </div>
      <div class="stat-card stat-card-highlight">
        <span class="stat-value">${stats.mediaNotas ? `★ ${stats.mediaNotas}` : "—"}</span>
        <span class="stat-label">Média das Notas (${stats.totalAvaliadas})</span>
      </div>
    </div>

    <div class="stats-breakdown-grid">
      <div class="breakdown-card">
        <h2 class="breakdown-title">Distribuição das Suas Notas</h2>
        <div class="bar-list">${barrasEstrelasHtml}</div>
      </div>

      <div class="breakdown-card">
        <h2 class="breakdown-title">Gêneros Mais Frequentes na Sua Lista</h2>
        <div class="bar-list">${barrasGenerosHtml}</div>
      </div>
    </div>

    <section>
      <div class="my-list-header">
        <h2 class="shelf-title">Minhas Obras</h2>
        <div class="my-list-tabs">
          ${abas
            .map(
              (aba) => `
              <button
                type="button"
                class="genre-chip ${abaAtiva === aba.id ? "active" : ""}"
                data-tab="${aba.id}"
              >
                ${aba.label}
              </button>
            `
            )
            .join("")}
        </div>
      </div>

      ${
        obrasFiltradas.length > 0
          ? `<div class="obras-grid">${obrasFiltradas
              .map((obra) => renderCardObra(obra, true))
              .join("")}</div>`
          : `<div class="empty-state">
              <p>Nenhuma obra encontrada nessa categoria.</p>
            </div>`
      }
    </section>
  `;
}

/* =========================================================
 * Interações na Página (Abas, Estrelas e Status)
 * ========================================================= */

document.addEventListener("click", async (e) => {
  const tabBtn = e.target.closest("[data-tab]");
  if (tabBtn) {
    abaAtiva = tabBtn.dataset.tab;
    renderPagina();
    return;
  }

  const starBtn = e.target.closest("[data-action='rate']");
  if (starBtn) {
    const idObra = Number(starBtn.dataset.idObra);
    const novaNota = Number(starBtn.dataset.star);

    try {
      await store.salvarStatusENota(idObra, null, novaNota);
      renderPagina();
      showToast(`Nota ${novaNota}★ salva!`, "success");
    } catch (err) {
      showToast(err.message, "error");
    }
  }
});

document.addEventListener("change", async (e) => {
  const statusSelect = e.target.closest("[data-action='status']");
  if (statusSelect) {
    const idObra = Number(statusSelect.dataset.idObra);
    const valor = statusSelect.value;
    if (!valor) return;

    try {
      if (valor === "__remover__") {
        await store.removerStatus(idObra);
        showToast("Obra removida da sua lista.", "info");
      } else {
        await store.salvarStatusENota(idObra, valor, undefined);
        showToast(`Status alterado para "${valor}".`, "success");
      }
      renderPagina();
    } catch (err) {
      showToast(err.message, "error");
    }
  }
});

init();