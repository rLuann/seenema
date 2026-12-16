import { auth } from "../auth.js";
import { store } from "../store.js";
import { obraApi, obraGeneroApi, statusObraApi, resolveMediaUrl } from "../api.js";
import { renderNavbar, showToast } from "../components.js";

const isLogged = auth.isAuthenticated();
const params = new URLSearchParams(window.location.search);
const obraId = Number(params.get("id"));

let obraAtual = null;
let statusComunidade = [];

renderNavbar("obra");

async function init() {
  const container = document.getElementById("obra-detalhes-container");

  if (!obraId || Number.isNaN(obraId)) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>Obra não encontrada</h3>
        <p style="margin: 0.5rem 0 1rem;">O identificador informado na URL é inválido.</p>
        <a href="./index.html" class="btn btn-primary">Ir para o Catálogo</a>
      </div>
    `;
    return;
  }

  try {
    await Promise.all([store.hydrate(), carregarEstatisticasComunidade()]);
    renderDetalhes();
  } catch (err) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>Erro ao carregar obra</h3>
        <p style="margin: 0.5rem 0 1rem;">${err.message}</p>
        <a href="./index.html" class="btn btn-secondary">Voltar ao Catálogo</a>
      </div>
    `;
  }
}

async function carregarEstatisticasComunidade() {
  try {
    const lista = await statusObraApi.listarPorObra(obraId);
    statusComunidade = Array.isArray(lista) ? lista : [];
  } catch {
    statusComunidade = [];
  }
}

function calcularMediaNotas() {
  const avaliadas = statusComunidade.filter((item) => item.nota !== null && item.nota !== undefined);
  if (avaliadas.length === 0) return null;

  const soma = avaliadas.reduce((acc, item) => acc + Number(item.nota), 0);
  return {
    media: (soma / avaliadas.length).toFixed(1),
    totalAvaliacoes: avaliadas.length,
  };
}

function renderDetalhes() {
  const container = document.getElementById("obra-detalhes-container");
  const obras = store.getObrasEnriquecidas();
  obraAtual = obras.find((o) => Number(o.id_obra) === obraId);

  if (!obraAtual) {
    container.innerHTML = `
      <div class="empty-state">
        <h3>Obra não encontrada</h3>
        <p style="margin: 0.5rem 0 1rem;">Esse título pode ter sido removido do catálogo.</p>
        <a href="./index.html" class="btn btn-primary">Voltar ao Catálogo</a>
      </div>
    `;
    return;
  }

  document.title = `${obraAtual.titulo} — SEEnema`;

  const resumoNotas = calcularMediaNotas();
  const statusUsuario = obraAtual.meuStatus?.status || "";
  const notaUsuario = Number(obraAtual.meuStatus?.nota || 0);

  const infoSerie =
    obraAtual.tipo === "Série" && (obraAtual.num_temporada || obraAtual.num_episodios)
      ? `<span class="meta-badge">
          ${obraAtual.num_temporada ? `Temp. ${obraAtual.num_temporada}` : ""}
          ${obraAtual.num_temporada && obraAtual.num_episodios ? " • " : ""}
          ${obraAtual.num_episodios ? `${obraAtual.num_episodios} eps.` : ""}
        </span>`
      : "";

  const generosHtml =
    obraAtual.generos.length > 0
      ? obraAtual.generos
          .map((g) => `<span class="genre-chip active" style="cursor: default;">${g.nome || g.nome_genero}</span>`)
          .join("")
      : `<span style="font-size: 0.85rem; color: var(--texto-mudo);">Sem gêneros vinculados</span>`;

  const estrelasHtml = [1, 2, 3, 4, 5]
    .map(
      (n) => `
      <button
        type="button"
        class="detail-star-btn ${n <= notaUsuario ? "active" : ""}"
        data-action="rate"
        data-star="${n}"
        title="Dar ${n} estrela(s)"
      >★</button>
    `
    )
    .join("");

  container.innerHTML = `
    <article class="obra-detail-card">
      <div>
        <img
          src="${resolveMediaUrl(obraAtual.posterPath ?? obraAtual.poster)}"
          alt="Pôster de ${obraAtual.titulo}"
          class="obra-detail-poster"
        />
      </div>

      <div>
        <div class="obra-meta-badges">
          <span class="meta-badge">${obraAtual.tipo || "Obra"}</span>
          ${obraAtual.ano_lancamento ? `<span class="meta-badge">${obraAtual.ano_lancamento}</span>` : ""}
          ${infoSerie}
          <span class="meta-badge rating-badge">
            ${
              resumoNotas
                ? `★ ${resumoNotas.media} (${resumoNotas.totalAvaliacoes} ${resumoNotas.totalAvaliacoes === 1 ? "avaliação" : "avaliações"})`
                : "★ Sem avaliações ainda"
            }
          </span>
        </div>

        <h1 class="obra-detail-title">${obraAtual.titulo}</h1>

        <div class="obra-genres-list">
          ${generosHtml}
        </div>

        <p class="obra-sinopse">${obraAtual.sinopse || "Nenhuma sinopse cadastrada."}</p>

        ${
          isLogged
            ? `
            <div class="user-interaction-box">
              <div class="user-interaction-grid">
                <div class="form-group" style="margin-bottom: 0;">
                  <label class="form-label" for="detail-status-select">Meu Status na Lista</label>
                  <select id="detail-status-select" class="form-control">
                    <option value="" ${!statusUsuario ? "selected" : ""}>+ Adicionar à minha lista</option>
                    <option value="Quero assistir" ${statusUsuario === "Quero assistir" ? "selected" : ""}>Quero assistir</option>
                    <option value="Assistindo" ${statusUsuario === "Assistindo" ? "selected" : ""}>Assistindo</option>
                    <option value="Reassistindo" ${statusUsuario === "Reassistindo" ? "selected" : ""}>Reassistindo</option>
                    <option value="Assistido" ${statusUsuario === "Assistido" ? "selected" : ""}>Assistido</option>
                    ${statusUsuario ? `<option value="__remover__">Remover da minha lista</option>` : ""}
                  </select>
                </div>

                <div>
                  <span class="form-label" style="display: block;">Minha Nota</span>
                  <div>${estrelasHtml}</div>
                </div>
              </div>
            </div>

            <div class="obra-admin-actions">
              <button type="button" id="btn-abrir-edicao" class="btn btn-secondary">
                Editar Obra
              </button>
              <button type="button" id="btn-excluir-obra" class="btn btn-danger">
                Excluir Obra
              </button>
            </div>
          `
            : `
            <div class="user-interaction-box">
              <p style="margin: 0; color: var(--texto-secundario); font-size: 0.92rem;">
                <a href="./login.html" style="color: var(--dourado-oscar); font-weight: 600;">Entre na sua conta</a>
                para adicionar esta obra à sua lista e dar sua nota.
              </p>
            </div>
          `
        }
      </div>
    </article>
  `;
}

/* =========================================================
 * Eventos da Página (Status, Estrelas, Edição e Exclusão)
 * ========================================================= */

document.addEventListener("change", async (e) => {
  if (e.target.id === "detail-status-select") {
    const valor = e.target.value;
    if (!valor) return;

    try {
      if (valor === "__remover__") {
        await store.removerStatus(obraId);
        showToast("Obra removida da sua lista.", "info");
      } else {
        await store.salvarStatusENota(obraId, valor, undefined);
        showToast(`Status atualizado para "${valor}".`, "success");
      }
      await carregarEstatisticasComunidade();
      renderDetalhes();
    } catch (err) {
      showToast(err.message, "error");
    }
  }

  if (e.target.id === "edit-tipo") {
    const camposSerie = document.getElementById("edit-campos-serie");
    if (e.target.value === "Série") {
      camposSerie.classList.remove("hidden");
    } else {
      camposSerie.classList.add("hidden");
    }
  }
});

document.addEventListener("click", async (e) => {
  const starBtn = e.target.closest("[data-action='rate']");
  if (starBtn) {
    const novaNota = Number(starBtn.dataset.star);
    try {
      await store.salvarStatusENota(obraId, null, novaNota);
      await carregarEstatisticasComunidade();
      renderDetalhes();
      showToast(`Nota ${novaNota}★ salva!`, "success");
    } catch (err) {
      showToast(err.message, "error");
    }
    return;
  }

  if (e.target.id === "btn-abrir-edicao" && obraAtual) {
    preencherModalEdicao();
    document.getElementById("modal-editar-obra").classList.remove("hidden");
    return;
  }

  if (e.target.id === "btn-excluir-obra" && obraAtual) {
    const confirmou = window.confirm(
      `Tem certeza que deseja excluir "${obraAtual.titulo}" do catálogo?`
    );
    if (!confirmou) return;

    try {
      await obraApi.deletar(obraId);
      showToast("Obra excluída com sucesso.", "success");
      setTimeout(() => {
        window.location.href = "./index.html";
      }, 600);
    } catch (err) {
      showToast(err.message, "error");
    }
    return;
  }

  const closeBtn = e.target.closest("[data-close-modal]");
  if (closeBtn) {
    document.getElementById(closeBtn.dataset.closeModal)?.classList.add("hidden");
  }
});

function preencherModalEdicao() {
  document.getElementById("edit-titulo").value = obraAtual.titulo || "";
  document.getElementById("edit-tipo").value = obraAtual.tipo || "Filme";
  document.getElementById("edit-ano").value = obraAtual.ano_lancamento || "";
  document.getElementById("edit-temporada").value = obraAtual.num_temporada || "";
  document.getElementById("edit-episodios").value = obraAtual.num_episodios || "";
  document.getElementById("edit-sinopse").value = obraAtual.sinopse || "";
  document.getElementById("edit-poster").value = "";

  const camposSerie = document.getElementById("edit-campos-serie");
  if (obraAtual.tipo === "Série") {
    camposSerie.classList.remove("hidden");
  } else {
    camposSerie.classList.add("hidden");
  }

  const idsAtuais = new Set(obraAtual.generos.map((g) => Number(g.id_genero)));
  const checkboxesContainer = document.getElementById("edit-generos-checkboxes");

  checkboxesContainer.innerHTML = store.generos
    .map((g) => {
      const idGen = Number(g.id_genero);
      const checked = idsAtuais.has(idGen) ? "checked" : "";
      return `
        <label class="checkbox-pill">
          <input type="checkbox" name="edit_generos_obra" value="${idGen}" ${checked} />
          <span>${g.nome || g.nome_genero}</span>
        </label>
      `;
    })
    .join("");
}

document.getElementById("form-editar-obra").addEventListener("submit", async (e) => {
  e.preventDefault();

  const titulo = document.getElementById("edit-titulo").value.trim();
  const tipo = document.getElementById("edit-tipo").value;
  const anoLancamento = document.getElementById("edit-ano").value;
  const numTemporada = document.getElementById("edit-temporada").value;
  const numEpisodios = document.getElementById("edit-episodios").value;
  const sinopse = document.getElementById("edit-sinopse").value.trim();
  const novoArquivoPoster = document.getElementById("edit-poster").files?.[0] || null;

  const generosMarcados = Array.from(
    document.querySelectorAll("input[name='edit_generos_obra']:checked")
  ).map((cb) => Number(cb.value));

  const btnSalvar = document.getElementById("btn-salvar-edicao");
  btnSalvar.disabled = true;
  btnSalvar.textContent = "Salvando...";

  try {
    let payload;
    if (novoArquivoPoster) {
      payload = new FormData();
      payload.append("titulo", titulo);
      payload.append("tipo", tipo);
      payload.append("sinopse", sinopse);
      if (anoLancamento) payload.append("ano_lancamento", anoLancamento);
      if (tipo === "Série" && numTemporada) payload.append("num_temporada", numTemporada);
      if (tipo === "Série" && numEpisodios) payload.append("num_episodios", numEpisodios);
      payload.append("poster", novoArquivoPoster);
    } else {
      payload = {
        titulo,
        tipo,
        sinopse,
        ...(obraAtual.poster ? { poster: obraAtual.poster } : {}),
        ...(anoLancamento ? { ano_lancamento: Number(anoLancamento) } : {}),
        ...(tipo === "Série" && numTemporada ? { num_temporada: Number(numTemporada) } : {}),
        ...(tipo === "Série" && numEpisodios ? { num_episodios: Number(numEpisodios) } : {}),
      };
    }

    await obraApi.atualizar(obraId, payload);

    const idsAnteriores = new Set(obraAtual.generos.map((g) => Number(g.id_genero)));
    const idsNovos = new Set(generosMarcados);

    const paraVincular = generosMarcados.filter((id) => !idsAnteriores.has(id));
    const paraDesvincular = Array.from(idsAnteriores).filter((id) => !idsNovos.has(id));

    await Promise.all([
      ...paraVincular.map((idGen) => obraGeneroApi.vincular(obraId, idGen)),
      ...paraDesvincular.map((idGen) => obraGeneroApi.desvincular(obraId, idGen)),
    ]);

    await store.hydrate();
    renderDetalhes();

    document.getElementById("modal-editar-obra").classList.add("hidden");
    showToast("Obra atualizada com sucesso!", "success");
  } catch (err) {
    showToast(err.message, "error");
  } finally {
    btnSalvar.disabled = false;
    btnSalvar.textContent = "Salvar Alterações";
  }
});

init();