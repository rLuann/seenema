import { useCallback, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Pressable,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { store } from "../services/store";
import { obraApi, statusObraApi } from "../services/api";
import PosterImage from "../components/PosterImage";
import { colors } from "../theme/colors";

const STATUS_OPCOES = [
  "Quero assistir",
  "Assistindo",
  "Reassistindo",
  "Assistido",
];

export default function DetalhesObraScreen({ route, navigation }) {
  const { obraId } = route.params;

  const [obra, setObra] = useState(null);
  const [statusComunidade, setStatusComunidade] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const [listaObras, listaStatus] = await Promise.all([
        store.hydrate(),
        statusObraApi.listarPorObra(obraId).catch(() => []),
      ]);
      const encontrada = listaObras.find(
        (o) => Number(o.id_obra) === Number(obraId)
      );
      setObra(encontrada || null);
      setStatusComunidade(Array.isArray(listaStatus) ? listaStatus : []);
      if (encontrada) {
        navigation.setOptions({ title: encontrada.titulo });
      }
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregando(false);
    }
  }, [obraId, navigation]);

  useFocusEffect(
    useCallback(() => {
      setConfirmandoExclusao(false);
      carregar();
    }, [carregar])
  );

  async function atualizarComunidade() {
    const lista = await statusObraApi.listarPorObra(obraId).catch(() => []);
    setStatusComunidade(Array.isArray(lista) ? lista : []);
  }

  async function alterarStatus(novoStatus) {
    setOcupado(true);
    setAviso(null);
    setErro(null);
    try {
      if (novoStatus === "__remover__") {
        await store.removerStatus(obraId);
        setAviso("Obra removida da sua lista.");
      } else {
        await store.salvarStatusENota(obraId, novoStatus, undefined);
        setAviso(`Status salvo: "${novoStatus}".`);
      }
      setObra(
        store.getObrasEnriquecidas().find((o) => o.id_obra === Number(obraId))
      );
      await atualizarComunidade();
    } catch (e) {
      setErro(e.message);
    } finally {
      setOcupado(false);
    }
  }

  async function darNota(nota) {
    setOcupado(true);
    setAviso(null);
    setErro(null);
    try {
      await store.salvarStatusENota(obraId, null, nota);
      setObra(
        store.getObrasEnriquecidas().find((o) => o.id_obra === Number(obraId))
      );
      await atualizarComunidade();
      setAviso(`Nota ${nota}★ salva!`);
    } catch (e) {
      setErro(e.message);
    } finally {
      setOcupado(false);
    }
  }

  async function excluirObra() {
    if (!confirmandoExclusao) {
      setConfirmandoExclusao(true);
      return;
    }

    setOcupado(true);
    setErro(null);
    try {
      await obraApi.deletar(obraId);
      navigation.goBack();
    } catch (e) {
      setErro(e.message);
      setConfirmandoExclusao(false);
      setOcupado(false);
    }
  }

  if (carregando) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.gold} />
      </View>
    );
  }

  if (!obra) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorTitle}>Obra não encontrada</Text>
        {erro && <Text style={styles.subText}>{erro}</Text>}
        <Pressable
          style={styles.secondaryBtn}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.secondaryBtnText}>Voltar ao Catálogo</Text>
        </Pressable>
      </View>
    );
  }

  const avaliadas = statusComunidade.filter(
    (item) => item.nota !== null && item.nota !== undefined
  );
  const mediaComunidade =
    avaliadas.length > 0
      ? (
          avaliadas.reduce((acc, item) => acc + Number(item.nota), 0) /
          avaliadas.length
        ).toFixed(1)
      : null;

  const statusAtual = obra.meuStatus?.status || "";
  const notaAtual = Number(obra.meuStatus?.nota || 0);

  return (
    <SafeAreaView style={styles.safe} edges={["bottom", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <PosterImage path={obra.posterPath} style={styles.poster} />

        <View style={styles.badgesRow}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{obra.tipo || "Obra"}</Text>
          </View>
          {obra.ano ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{obra.ano}</Text>
            </View>
          ) : null}
          {obra.tipo === "Série" && (obra.num_temporada || obra.num_episodios) ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {obra.num_temporada ? `Temp. ${obra.num_temporada}` : ""}
                {obra.num_temporada && obra.num_episodios ? " • " : ""}
                {obra.num_episodios ? `${obra.num_episodios} eps.` : ""}
              </Text>
            </View>
          ) : null}
          <View style={styles.badgeGold}>
            <Text style={styles.badgeGoldText}>
              {mediaComunidade
                ? `★ ${mediaComunidade} (${avaliadas.length})`
                : "★ Sem notas"}
            </Text>
          </View>
        </View>

        <Text style={styles.title}>{obra.titulo}</Text>

        <View style={styles.genresRow}>
          {obra.generos.length > 0 ? (
            obra.generos.map((g) => (
              <View key={g.id_genero} style={styles.genrePill}>
                <Text style={styles.genrePillText}>{g.nome}</Text>
              </View>
            ))
          ) : (
            <Text style={styles.muted}>Sem gêneros vinculados</Text>
          )}
        </View>

        <Text style={styles.sinopse}>{obra.sinopse}</Text>

        {aviso && <Text style={styles.avisoBox}>{aviso}</Text>}
        {erro && <Text style={styles.errorBox}>{erro}</Text>}

        <View style={styles.panel}>
          <Text style={styles.panelLabel}>Meu Status na Lista</Text>
          <View style={styles.statusGrid}>
            {STATUS_OPCOES.map((opcao) => {
              const ativo = statusAtual === opcao;
              return (
                <Pressable
                  key={opcao}
                  style={[styles.statusBtn, ativo && styles.statusBtnActive]}
                  onPress={() => alterarStatus(opcao)}
                  disabled={ocupado}
                >
                  <Text
                    style={[
                      styles.statusBtnText,
                      ativo && styles.statusBtnTextActive,
                    ]}
                  >
                    {opcao}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {statusAtual ? (
            <Pressable
              style={styles.removeStatusBtn}
              onPress={() => alterarStatus("__remover__")}
              disabled={ocupado}
            >
              <Text style={styles.removeStatusText}>Remover da minha lista</Text>
            </Pressable>
          ) : null}

          <Text style={[styles.panelLabel, { marginTop: 18 }]}>Minha Nota</Text>
          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((n) => (
              <Pressable
                key={n}
                onPress={() => darNota(n)}
                disabled={ocupado}
                style={styles.starBtn}
              >
                <Text
                  style={[
                    styles.starIcon,
                    n <= notaAtual && styles.starIconActive,
                  ]}
                >
                  ★
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.adminRow}>
          <Pressable
            style={[styles.secondaryBtn, { flex: 1 }]}
            onPress={() => navigation.navigate("FormObra", { obraId: obra.id_obra })}
            disabled={ocupado}
          >
            <Text style={styles.secondaryBtnText}>Editar Obra</Text>
          </Pressable>

          <Pressable
            style={[
              styles.dangerBtn,
              confirmandoExclusao && styles.dangerBtnConfirm,
              { flex: 1 },
            ]}
            onPress={excluirObra}
            disabled={ocupado}
          >
            <Text
              style={[
                styles.dangerBtnText,
                confirmandoExclusao && { color: colors.text },
              ]}
            >
              {confirmandoExclusao ? "Toque de novo para excluir" : "Excluir Obra"}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  center: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  content: {
    padding: 18,
    paddingBottom: 40,
  },
  poster: {
    width: 210,
    height: 315,
    borderRadius: 10,
    alignSelf: "center",
    marginBottom: 18,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
  },
  badgesRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    marginBottom: 10,
  },
  badge: {
    backgroundColor: "rgba(122, 28, 46, 0.28)",
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: { color: "#F3D7DD", fontSize: 12, fontWeight: "600" },
  badgeGold: {
    backgroundColor: "rgba(229, 184, 75, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(229, 184, 75, 0.45)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeGoldText: { color: colors.gold, fontSize: 12, fontWeight: "700" },
  title: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 10,
  },
  genresRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 14,
  },
  genrePill: {
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.primary,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  genrePillText: { color: colors.text, fontSize: 12 },
  muted: { color: colors.textMuted, fontSize: 13 },
  sinopse: {
    color: "#C7BFC3",
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 18,
  },
  avisoBox: {
    backgroundColor: "rgba(34, 197, 94, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(34, 197, 94, 0.45)",
    color: "#86EFAC",
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
    fontSize: 13,
  },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: "rgba(220, 38, 38, 0.45)",
    color: "#FCA5A5",
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
    fontSize: 13,
  },
  panel: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 12,
    padding: 14,
    marginBottom: 18,
  },
  panelLabel: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: "600",
    marginBottom: 10,
  },
  statusGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  statusBtn: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
  },
  statusBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  statusBtnText: { color: colors.textSecondary, fontSize: 13, fontWeight: "600" },
  statusBtnTextActive: { color: colors.text },
  removeStatusBtn: {
    marginTop: 10,
    alignSelf: "flex-start",
  },
  removeStatusText: {
    color: "#FCA5A5",
    fontSize: 12,
    textDecorationLine: "underline",
  },
  starsRow: {
    flexDirection: "row",
    gap: 8,
  },
  starBtn: {
    padding: 4,
  },
  starIcon: {
    fontSize: 32,
    color: "#4A4246",
  },
  starIconActive: {
    color: colors.gold,
  },
  adminRow: {
    flexDirection: "row",
    gap: 10,
  },
  secondaryBtn: {
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  secondaryBtnText: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
  dangerBtn: {
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: "rgba(220, 38, 38, 0.5)",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  dangerBtnConfirm: {
    backgroundColor: colors.danger,
    borderColor: colors.danger,
  },
  dangerBtnText: {
    color: "#FCA5A5",
    fontSize: 13,
    fontWeight: "700",
    textAlign: "center",
  },
  errorTitle: { color: "#FCA5A5", fontSize: 16, fontWeight: "bold" },
  subText: { color: colors.textSecondary, textAlign: "center" },
});