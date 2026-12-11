import { obraApi, generoApi, obraGeneroApi, statusObraApi } from "./api.js";
import { auth } from "./auth.js";

export const store = {
  obras: [],
  generos: [],
  obraGeneros: [],
  meusStatus: [],

  async hydrate() {
    const userId = auth.getUserId();

    const [obras, generos, obraGeneros, meusStatus] = await Promise.all([
      obraApi.listarTodas().catch(() => []),
      generoApi.listarTodos().catch(() => []),
      obraGeneroApi.listarTodos().catch(() => []),
      userId ? statusObraApi.listarPorUsuario(userId).catch(() => []) : Promise.resolve([]),
    ]);

    this.obras = Array.isArray(obras) ? obras : [];
    this.generos = Array.isArray(generos) ? generos : [];
    this.obraGeneros = Array.isArray(obraGeneros) ? obraGeneros : [];
    this.meusStatus = Array.isArray(meusStatus) ? meusStatus : [];

    return this.getObrasEnriquecidas();
  },

  getObrasEnriquecidas() {
    const generoMap = new Map(
      this.generos.map((g) => [Number(g.id_genero), g.nome || g.nome_genero || "Gênero"])
    );

    const statusMap = new Map(
      this.meusStatus.map((s) => [Number(s.id_obra), s])
    );

    return this.obras.map((obra) => {
      const idObra = Number(obra.id_obra);

      const generosDaObra = this.obraGeneros
        .filter((og) => Number(og.id_obra) === idObra)
        .map((og) => ({
          id_genero: Number(og.id_genero),
          nome: generoMap.get(Number(og.id_genero)) || `#${og.id_genero}`,
        }));

      const meuStatus = statusMap.get(idObra) || null;

      return {
        ...obra,
        id_obra: idObra,
        titulo: obra.titulo || obra.nome || "Título sem nome",
        sinopse: obra.sinopse || "Sem sinopse cadastrada.",
        ano: obra.ano || obra.ano_lancamento || "",
        posterPath: obra.imagem || obra.poster || obra.capa || null,
        generos: generosDaObra,
        meuStatus,
      };
    });
  },

  async salvarStatusENota(idObra, statusDesejado, notaDesejada) {
    const idUsuario = auth.getUserId();
    if (!idUsuario) throw new Error("Faça login para interagir com as obras.");

    const idObraNum = Number(idObra);
    const existente = this.meusStatus.find((s) => Number(s.id_obra) === idObraNum);

    let statusFinal = statusDesejado ?? existente?.status ?? "Assistido";
    const notaFinal = notaDesejada !== undefined ? notaDesejada : (existente?.nota ?? null);

    // Regra de consistência: se deu nota e ainda não assistiu, marca como "Assistido"
    if (notaFinal !== null && (!existente || statusFinal === "Quero assistir")) {
      statusFinal = "Assistido";
    }

    let registroAtualizado;
    if (existente) {
      registroAtualizado = await statusObraApi.atualizar(idUsuario, idObraNum, {
        status: statusFinal,
        nota: notaFinal,
      });
      const idx = this.meusStatus.findIndex((s) => Number(s.id_obra) === idObraNum);
      this.meusStatus[idx] = registroAtualizado || {
        id_usuario: idUsuario,
        id_obra: idObraNum,
        status: statusFinal,
        nota: notaFinal,
      };
    } else {
      registroAtualizado = await statusObraApi.criar({
        id_usuario: idUsuario,
        id_obra: idObraNum,
        status: statusFinal,
        nota: notaFinal,
      });
      this.meusStatus.push(
        registroAtualizado || {
          id_usuario: idUsuario,
          id_obra: idObraNum,
          status: statusFinal,
          nota: notaFinal,
        }
      );
    }

    return this.getObrasEnriquecidas().find((o) => o.id_obra === idObraNum);
  },

  async removerStatus(idObra) {
    const idUsuario = auth.getUserId();
    if (!idUsuario) return;

    const idObraNum = Number(idObra);
    await statusObraApi.deletar(idUsuario, idObraNum);
    this.meusStatus = this.meusStatus.filter((s) => Number(s.id_obra) !== idObraNum);
  },

  sortearObra(idGenero = null) {
    const todas = this.getObrasEnriquecidas();
    let candidatas = todas.filter((o) => o.meuStatus?.status === "Quero assistir");

    // Se a fila pessoal estiver vazia, sorteia entre obras ainda não assistidas do catálogo
    if (candidatas.length === 0) {
      candidatas = todas.filter((o) => o.meuStatus?.status !== "Assistido");
    }

    if (idGenero) {
      const idGenNum = Number(idGenero);
      candidatas = candidatas.filter((o) =>
        o.generos.some((g) => g.id_genero === idGenNum)
      );
    }

    if (candidatas.length === 0) return null;
    const indiceAleatorio = Math.floor(Math.random() * candidatas.length);
    return candidatas[indiceAleatorio];
  },
};