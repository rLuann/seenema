import { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  FlatList,
  ScrollView,
  Pressable,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { store } from "../services/store";
import PosterImage from "../components/PosterImage";
import { colors } from "../theme/colors";

export default function EstatisticasScreen({ navigation }) {
  const [obras, setObras] = useState([]);
  const [abaAtiva, setAbaAtiva] = useState("todas");
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErro(null);
    try {
      const lista = await store.hydrate();
      setObras(lista);
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar])
  );

  const stats = useMemo(() => {
    const naLista = obras.filter((o) => Boolean(o.meuStatus));
    const assistidas = naLista.filter(
      (o) => o.meuStatus.status === "Assistido"
    );
    const emAndamento = naLista.filter(
      (o) =>
        o.meuStatus.status === "Assistindo" ||
        o.meuStatus.status === "Reassistindo"
    );
    const naFila = naLista.filter(
      (o) => o.meuStatus.status === "Quero assistir"
    );
    const avaliadas = naLista.filter(
      (o) =>
        o.meuStatus?.nota !== null &&
        o.meuStatus?.nota !== undefined &&
        Number(o.meuStatus.nota) > 0
    );

    const mediaNotas =
      avaliadas.length > 0
        ? (
            avaliadas.reduce((acc, o) => acc + Number(o.meuStatus.nota), 0) /
            avaliadas.length
          ).toFixed(1)
        : null;

    const contagemEstrelas = [5, 4, 3, 2, 1].map((estrela) => ({
      estrela,
      qtd: avaliadas.filter((o) => Number(o.meuStatus.nota) === estrela).length,
    }));

    const mapaGeneros = new Map();
    for (const obra of naLista) {
      for (const g of obra.generos || []) {
        if (!g.nome) continue;
        mapaGeneros.set(g.nome, (mapaGeneros.get(g.nome) || 0) + 1);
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
  }, [obras]);

  const obrasFiltradas = useMemo(() => {
    switch (abaAtiva) {
      case "assistidas":
        return stats.naLista.filter((o) => o.meuStatus.status === "Assistido");
      case "andamento":
        return stats.naLista.filter(
          (o) =>
            o.meuStatus.status === "Assistindo" ||
            o.meuStatus.status === "Reassistindo"
        );
      case "fila":
        return stats.naLista.filter(
          (o) => o.meuStatus.status === "Quero assistir"
        );
      case "favoritas":
        return stats.naLista.filter((o) => Number(o.meuStatus.nota) === 5);
      default:
        return stats.naLista;
    }
  }, [stats.naLista, abaAtiva]);

  if (carregando) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.gold} />
      </View>
    );
  }

  if (erro) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorTitle}>Erro ao carregar</Text>
        <Text style={styles.muted}>{erro}</Text>
        <Pressable style={styles.retryBtn} onPress={carregar}>
          <Text style={styles.retryText}>Tentar de novo</Text>
        </Pressable>
      </View>
    );
  }

  const maxEstrela = Math.max(1, ...stats.contagemEstrelas.map((e) => e.qtd));
  const maxGenero = Math.max(1, ...stats.topGeneros.map((g) => g.qtd));

  const abas = [
    { id: "todas", label: `Todas (${stats.totalLista})` },
    { id: "assistidas", label: `Assistidas (${stats.assistidas})` },
    { id: "andamento", label: `Andamento (${stats.emAndamento})` },
    { id: "fila", label: `Fila (${stats.naFila})` },
    { id: "favoritas", label: "Favoritas 5★" },
  ];

  const headerContent = (
    <View style={styles.headerBlock}>
      <View style={styles.kpiGrid}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiValue}>{stats.totalLista}</Text>
          <Text style={styles.kpiLabel}>Total na Lista</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiValue}>{stats.assistidas}</Text>
          <Text style={styles.kpiLabel}>Assistidas</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiValue}>{stats.emAndamento}</Text>
          <Text style={styles.kpiLabel}>Em Andamento</Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiValue}>{stats.naFila}</Text>
          <Text style={styles.kpiLabel}>Na Fila</Text>
        </View>
        <View style={[styles.kpiCard, styles.kpiHighlight]}>
          <Text style={styles.kpiValueGold}>
            {stats.mediaNotas ? `★ ${stats.mediaNotas}` : "—"}
          </Text>
          <Text style={styles.kpiLabel}>
            Média das Notas ({stats.totalAvaliadas})
          </Text>
        </View>
      </View>

      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Distribuição das Suas Notas</Text>
        {stats.contagemEstrelas.map(({ estrela, qtd }) => (
          <View key={estrela} style={styles.barRow}>
            <Text style={styles.barLabel}>
              {estrela} {estrela === 1 ? "estrela" : "estrelas"}
            </Text>
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.barFillGold,
                  { width: `${Math.round((qtd / maxEstrela) * 100)}%` },
                ]}
              />
            </View>
            <Text style={styles.barCount}>{qtd}</Text>
          </View>
        ))}
      </View>

      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Gêneros Mais Frequentes</Text>
        {stats.topGeneros.length > 0 ? (
          stats.topGeneros.map(({ nome, qtd }) => (
            <View key={nome} style={styles.barRow}>
              <Text style={styles.barLabel} numberOfLines={1}>
                {nome}
              </Text>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.barFill,
                    { width: `${Math.round((qtd / maxGenero) * 100)}%` },
                  ]}
                />
              </View>
              <Text style={styles.barCount}>{qtd}</Text>
            </View>
          ))
        ) : (
          <Text style={styles.muted}>
            Adicione obras com gêneros à sua lista para ver seus favoritos aqui.
          </Text>
        )}
      </View>

      <Text style={styles.sectionTitle}>Minhas Obras</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabsRow}
      >
        {abas.map((aba) => (
          <Pressable
            key={aba.id}
            style={[styles.tabChip, abaAtiva === aba.id && styles.tabChipActive]}
            onPress={() => setAbaAtiva(aba.id)}
          >
            <Text
              style={[
                styles.tabChipText,
                abaAtiva === aba.id && styles.tabChipTextActive,
              ]}
            >
              {aba.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={["bottom", "left", "right"]}>
      <FlatList
        data={obrasFiltradas}
        keyExtractor={(item) => String(item.id_obra)}
        numColumns={2}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={headerContent}
        renderItem={({ item }) => (
          <Pressable
            style={styles.card}
            onPress={() =>
              navigation.navigate("DetalhesObra", {
                obraId: item.id_obra,
                titulo: item.titulo,
              })
            }
          >
            <PosterImage path={item.posterPath} style={styles.poster} />
            <View style={styles.cardInfo}>
              <Text style={styles.cardTitle} numberOfLines={2}>
                {item.titulo}
              </Text>
              <View style={styles.cardMetaRow}>
                <Text style={styles.cardStatus}>{item.meuStatus?.status}</Text>
                {Number(item.meuStatus?.nota || 0) > 0 && (
                  <Text style={styles.cardRating}>★ {item.meuStatus.nota}</Text>
                )}
              </View>
            </View>
          </Pressable>
        )}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            Nenhuma obra nessa categoria ainda.
          </Text>
        }
      />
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
    gap: 10,
  },
  errorTitle: { color: "#FCA5A5", fontSize: 16, fontWeight: "bold" },
  muted: { color: colors.textSecondary, fontSize: 13 },
  retryBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryText: { color: colors.text, fontWeight: "700" },
  listContent: { padding: 14, paddingBottom: 36 },
  headerBlock: { marginBottom: 14 },
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 10,
    marginBottom: 14,
  },
  kpiCard: {
    width: "48%",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    padding: 14,
  },
  kpiHighlight: {
    width: "100%",
    borderColor: "rgba(229, 184, 75, 0.5)",
    backgroundColor: "rgba(122, 28, 46, 0.22)",
  },
  kpiValue: { color: colors.text, fontSize: 26, fontWeight: "bold" },
  kpiValueGold: { color: colors.gold, fontSize: 26, fontWeight: "bold" },
  kpiLabel: { color: colors.textSecondary, fontSize: 12, marginTop: 4 },
  chartCard: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
    gap: 10,
  },
  chartTitle: { color: colors.text, fontSize: 15, fontWeight: "700", marginBottom: 2 },
  barRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  barLabel: { color: "#C7BFC3", fontSize: 12, width: 108 },
  barTrack: {
    flex: 1,
    height: 8,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    borderRadius: 999,
    overflow: "hidden",
  },
  barFill: { height: "100%", backgroundColor: colors.primary, borderRadius: 999 },
  barFillGold: { height: "100%", backgroundColor: colors.gold, borderRadius: 999 },
  barCount: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: "600",
    width: 24,
    textAlign: "right",
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "bold",
    marginTop: 8,
    marginBottom: 10,
  },
  tabsRow: { gap: 6, paddingBottom: 4 },
  tabChip: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  tabChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabChipText: { color: colors.textSecondary, fontSize: 12, fontWeight: "600" },
  tabChipTextActive: { color: colors.text },
  gridRow: { justifyContent: "space-between", marginBottom: 12 },
  card: {
    width: "48%",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 10,
    overflow: "hidden",
  },
  poster: { width: "100%", height: 220 },
  cardInfo: { padding: 10, gap: 4 },
  cardTitle: { color: colors.text, fontSize: 13, fontWeight: "700" },
  cardMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardStatus: { color: colors.textSecondary, fontSize: 11 },
  cardRating: { color: colors.gold, fontSize: 11, fontWeight: "700" },
  emptyText: {
    color: colors.textMuted,
    textAlign: "center",
    paddingVertical: 24,
  },
});