import { auth } from "../auth.js";
import { store } from "../store.js";
import { obraApi, generoApi, obraGeneroApi, resolveMediaUrl } from "../api.js";
import { renderNavbar, renderCardObra, showToast } from "../components.js";

const filtros = {
  busca: "",
  status: "todos",
  generoId: null,
};

const isLogged = auth.isAuthenticated();

/* Inicialização */
renderNavbar("home");

const btnAbrirNovaObra = document.getElementById("btn-abrir-nova-obra");
if (isLogged && btnAbrirNovaObra) {
  btnAbrirNovaObra.classList.remove("hidden");
}

async function init() {
  try {
    await store.hydrate();
    renderFiltrosDeGenero();
    renderizarTudo();
  } catch (err) {
    showToast(`Erro ao carregar catálogo: ${err.message}`, "error");
  }
}

/* =========================================================
 * Renderização das Prateleiras Pessoais e Catálogo
 * ========================================================= */

function renderizarTudo() {
  const obras = store.getObrasEnriquecidas();
  renderPrateleirasPessoais(obras);
  renderCatalogoFiltrado(obras);
}

function renderPrateleirasPessoais(obras) {
  const container = document.getElementById("minhas-prateleiras");
  if (!isLogged || !container) return;

  const emAndamento = obras.filter(
    (o) => o.meuStatus?.status === "Assistindo" || o.meuStatus?.status === "Reassistindo"
  );
  const queroAssistir = obras.filter((o) => o.meuStatus?.status === "Quero assistir");
  const obrasPrimas = obras.filter(
    (o) => o.meuStatus?.status === "Assistido" && Number(o.meuStatus?.nota) === 5
  );

  const prateleiras = [
    { titulo: "▶ Continuar Assistindo", itens: emAndamento },
    { titulo: "🎟️ Minha Fila (Quero Assistir)", itens: queroAssistir },
    { titulo: "★ Obras-Primas (5 Estrelas)", itens: obrasPrimas },
  ].filter((p) => p.itens.length > 0);

  if (prateleiras.length === 0) {
    container.classList.add("hidden");
    container.innerHTML = "";
    return;
  }

  container.classList.remove("hidden");
  container.innerHTML = prateleiras
    .map(
      (p) => `
      <div>
        <div class="shelf-header">
          <h2 class="shelf-title">${p.titulo} <span class="shelf-count">${p.itens.length}</span></h2>
        </div>
        <div class="shelf-track">
          ${p.itens.map((obra) => renderCardObra(obra, true)).join("")}
        </div>
      </div>
    `
    )
    .join("");
}

function renderCatalogoFiltrado(obras) {
  const grid = document.getElementById("catalogo-grid");
  const contador = document.getElementById("contador-catalogo");

  const filtradas = obras.filter((obra) => {
    const bateBusca = obra.titulo.toLowerCase().includes(filtros.busca.toLowerCase());

    const bateGenero =
      !filtros.generoId || obra.generos.some((g) => g.id_genero === filtros.generoId);

    let bateStatus = true;
    if (filtros.status === "sem_status") {
      bateStatus = !obra.meuStatus;
    } else if (filtros.status !== "todos") {
      bateStatus = obra.meuStatus?.status === filtros.status;
    }

    return bateBusca && bateGenero && bateStatus;
  });

  contador.textContent = filtradas.length;

  if (filtradas.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <h3>Nenhuma obra encontrada</h3>
        <p style="margin-top: 0.4rem;">
          ${
            obras.length === 0
              ? "O catálogo ainda está vazio. Clique em '+ Adicionar Obra' acima para cadastrar o primeiro filme!"
              : "Tente limpar os filtros de busca, status ou gênero."
          }
        </p>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtradas.map((obra) => renderCardObra(obra, isLogged)).join("");
}

function renderFiltrosDeGenero() {
  const chipsContainer = document.getElementById("filtro-generos");
  const roletaSelect = document.getElementById("roleta-genero");
  const checkboxesContainer = document.getElementById("obra-generos-checkboxes");

  // Chips da barra de filtro
  chipsContainer.innerHTML = `
    <button type="button" class="genre-chip ${filtros.generoId === null ? "active" : ""}" data-genero="">
      Todos
    </button>
    ${store.generos
      .map(
        (g) => `
        <button
          type="button"
          class="genre-chip ${filtros.generoId === Number(g.id_genero) ? "active" : ""}"
          data-genero="${g.id_genero}"
        >
          ${g.nome || g.nome_genero}
        </button>
      `
      )
      .join("")}
  `;

  // Select da Roleta
  roletaSelect.innerHTML = `
    <option value="">Qualquer gênero</option>
    ${store.generos
      .map((g) => `<option value="${g.id_genero}">${g.nome || g.nome_genero}</option>`)
      .join("")}
  `;

  // Checkboxes do Modal de Cadastro de Obra
  checkboxesContainer.innerHTML =
    store.generos.length > 0
      ? store.generos
          .map(
            (g) => `
            <label class="checkbox-pill">
              <input type="checkbox" name="generos_obra" value="${g.id_genero}" />
              <span>${g.nome || g.nome_genero}</span>
            </label>
          `
          )
          .join("")
      : `<span style="font-size: 0.82rem; color: var(--texto-mudo);">Nenhum gênero cadastrado ainda. Crie um abaixo!</span>`;
}

/* =========================================================
 * Delegação de Eventos (Estrelas e Seletor de Status)
 * ========================================================= */

document.addEventListener("click", async (e) => {
  // Clique nas estrelas (1 a 5)
  const starBtn = e.target.closest("[data-action='rate']");
  if (starBtn) {
    const idObra = Number(starBtn.dataset.idObra);
    const novaNota = Number(starBtn.dataset.star);

    try {
      await store.salvarStatusENota(idObra, null, novaNota);
      renderizarTudo();
      showToast(`Nota ${novaNota}★ salva!`, "success");
    } catch (err) {
      showToast(err.message, "error");
    }
    return;
  }

  // Clique nos chips de filtro de gênero
  const genreChip = e.target.closest(".genre-chip");
  if (genreChip) {
    const val = genreChip.dataset.genero;
    filtros.generoId = val ? Number(val) : null;
    renderFiltrosDeGenero();
    renderizarTudo();
    return;
  }

  // Fechar modais
  const closeBtn = e.target.closest("[data-close-modal]");
  if (closeBtn) {
    document.getElementById(closeBtn.dataset.closeModal)?.classList.add("hidden");
  }
});

document.addEventListener("change", async (e) => {
  // Alteração do select de status no card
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
        showToast(`Marcado como "${valor}".`, "success");
      }
      renderizarTudo();
    } catch (err) {
      showToast(err.message, "error");
    }
  }
});

/* =========================================================
 * Filtros de Busca e Status
 * ========================================================= */

document.getElementById("busca-titulo").addEventListener("input", (e) => {
  filtros.busca = e.target.value;
  renderizarTudo();
});

document.getElementById("filtro-status").addEventListener("change", (e) => {
  filtros.status = e.target.value;
  renderizarTudo();
});

/* =========================================================
 * Modal 1: Roleta ("O que assistir hoje?")
 * ========================================================= */

document.getElementById("btn-abrir-roleta").addEventListener("click", () => {
  document.getElementById("roleta-resultado").innerHTML = "";
  document.getElementById("modal-roleta").classList.remove("hidden");
});

document.getElementById("btn-sortear-obra").addEventListener("click", () => {
  const generoId = document.getElementById("roleta-genero").value || null;
  const escolhida = store.sortearObra(generoId);
  const box = document.getElementById("roleta-resultado");

  if (!escolhida) {
    box.innerHTML = `
      <p style="margin-top: 1rem; color: var(--texto-secundario); font-size: 0.9rem;">
        Nenhuma obra disponível para sorteio com esse filtro.
      </p>
    `;
    return;
  }

  box.innerHTML = `
    <div class="roulette-result">
      <img src="${resolveMediaUrl(escolhida.posterPath)}" alt="${escolhida.titulo}" />
      <div>
        <span style="font-size: 0.75rem; color: var(--dourado-oscar); font-weight: 700;">SESSÃO ESCOLHIDA</span>
        <h4 style="margin: 0.2rem 0;">${escolhida.titulo}</h4>
        <p style="font-size: 0.82rem; color: var(--texto-secundario); margin-bottom: 0.75rem;">
          ${escolhida.sinopse.slice(0, 110)}${escolhida.sinopse.length > 110 ? "..." : ""}
        </p>
        <a href="./obra.html?id=${escolhida.id_obra}" class="btn btn-primary" style="padding: 0.45rem 0.9rem; font-size: 0.82rem;">
          Abrir Obra
        </a>
      </div>
    </div>
  `;
});

/* =========================================================
 * Modal 2: Cadastro de Nova Obra e Gênero
 * ========================================================= */

const selectTipoObra = document.getElementById("obra-tipo");
const camposSerie = document.getElementById("campos-serie");

selectTipoObra?.addEventListener("change", () => {
  if (selectTipoObra.value === "Série") {
    camposSerie?.classList.remove("hidden");
  } else {
    camposSerie?.classList.add("hidden");
  }
});

btnAbrirNovaObra?.addEventListener("click", () => {
  document.getElementById("modal-nova-obra").classList.remove("hidden");
});

document.getElementById("btn-criar-genero").addEventListener("click", async () => {
  const input = document.getElementById("novo-genero-nome");
  const nome = input.value.trim();
  if (!nome) return;

  try {
    await generoApi.criar(nome);
    input.value = "";
    await store.hydrate();
    renderFiltrosDeGenero();
    showToast(`Gênero "${nome}" criado!`, "success");
  } catch (err) {
    showToast(err.message, "error");
  }
});

document.getElementById("form-nova-obra").addEventListener("submit", async (e) => {
  e.preventDefault();

  const titulo = document.getElementById("obra-titulo").value.trim();
  const tipo = document.getElementById("obra-tipo").value;
  const anoLancamento = document.getElementById("obra-ano").value;
  const numTemporada = document.getElementById("obra-temporada")?.value;
  const numEpisodios = document.getElementById("obra-episodios")?.value;
  const sinopse = document.getElementById("obra-sinopse").value.trim();
  const arquivoPoster = document.getElementById("obra-imagem").files?.[0] || null;
  const statusInicial = document.getElementById("obra-status-inicial").value;

  const generosSelecionados = Array.from(
    document.querySelectorAll("input[name='generos_obra']:checked")
  ).map((cb) => Number(cb.value));

  const btnSalvar = document.getElementById("btn-salvar-obra");
  btnSalvar.disabled = true;
  btnSalvar.textContent = "Salvando...";

  try {
    let payload;
    if (arquivoPoster) {
      payload = new FormData();
      payload.append("titulo", titulo);
      payload.append("tipo", tipo);
      payload.append("sinopse", sinopse);
      if (anoLancamento) payload.append("ano_lancamento", anoLancamento);
      if (tipo === "Série" && numTemporada) payload.append("num_temporada", numTemporada);
      if (tipo === "Série" && numEpisodios) payload.append("num_episodios", numEpisodios);
      payload.append("poster", arquivoPoster);
    } else {
      payload = {
        titulo,
        tipo,
        sinopse,
        ...(anoLancamento ? { ano_lancamento: Number(anoLancamento) } : {}),
        ...(tipo === "Série" && numTemporada ? { num_temporada: Number(numTemporada) } : {}),
        ...(tipo === "Série" && numEpisodios ? { num_episodios: Number(numEpisodios) } : {}),
      };
    }

    const resposta = await obraApi.criar(payload);
    const idObraCriada = Number(resposta.obra?.id_obra ?? resposta.id_obra);

    // Vincula os gêneros marcados em paralelo
    if (generosSelecionados.length > 0 && idObraCriada) {
      await Promise.all(
        generosSelecionados.map((idGen) => obraGeneroApi.vincular(idObraCriada, idGen))
      );
    }

    // Registra o status inicial se o usuário escolheu
    if (statusInicial && idObraCriada) {
      await store.salvarStatusENota(idObraCriada, statusInicial, null);
    }

    await store.hydrate();
    renderFiltrosDeGenero();
    renderizarTudo();

    e.target.reset();
    camposSerie?.classList.add("hidden");
    document.getElementById("modal-nova-obra").classList.add("hidden");
    showToast(`"${titulo}" adicionado ao catálogo!`, "success");
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    btnSalvar.disabled = false;
    btnSalvar.textContent = "Salvar Obra";
  }
});

init();