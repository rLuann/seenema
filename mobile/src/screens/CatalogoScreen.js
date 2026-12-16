import { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  FlatList,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Modal,
  StyleSheet,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { store } from "../services/store";
import { auth } from "../services/auth";
import PosterImage from "../components/PosterImage";
import { colors } from "../theme/colors";

const TIPOS = ["Todos", "Filme", "Série"];

export default function CatalogoScreen({ navigation }) {
  const [obras, setObras] = useState([]);
  const [generos, setGeneros] = useState([]);
  const [busca, setBusca] = useState("");
  const [tipoFiltro, setTipoFiltro] = useState("Todos");
  const [generoFiltro, setGeneroFiltro] = useState(null);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState(null);

  const [modalRoleta, setModalRoleta] = useState(false);
  const [sorteada, setSorteada] = useState(null);

  const carregar = useCallback(async (silencioso = false) => {
    if (!silencioso) setCarregando(true);
    setErro(null);
    try {
      const lista = await store.hydrate();
      setObras(lista);
      setGeneros(store.generos);
    } catch (e) {
      setErro(e.message);
    } finally {
      setCarregando(false);
      setAtualizando(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      carregar(obras.length > 0);
    }, [carregar, obras.length])
  );

  function aoPuxar() {
    setAtualizando(true);
    carregar(true);
  }

  function sortear() {
    const escolhida = store.sortearObra(generoFiltro);
    setSorteada(escolhida);
    setModalRoleta(true);
  }

  const obrasFiltradas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return obras.filter((obra) => {
      const matchBusca =
        !termo || obra.titulo.toLowerCase().includes(termo);
      const matchTipo =
        tipoFiltro === "Todos" || obra.tipo === tipoFiltro;
      const matchGenero =
        !generoFiltro ||
        obra.generos.some((g) => g.id_genero === Number(generoFiltro));
      return matchBusca && matchTipo && matchGenero;
    });
  }, [obras, busca, tipoFiltro, generoFiltro]);

  function renderCard({ item }) {
    const status = item.meuStatus?.status;
    const nota = Number(item.meuStatus?.nota || 0);

    return (
      <Pressable
        style={styles.card}
        onPress={() =>
          navigation.navigate("DetalhesObra", {
            obraId: item.id_obra,
            titulo: item.titulo,
          })
        }
      >
        <View style={styles.posterWrapper}>
          <PosterImage path={item.posterPath} style={styles.poster} />
          {status && (
            <View style={styles.statusBadge}>
              <Text style={styles.statusBadgeText} numberOfLines={1}>
                {status}
              </Text>
            </View>
          )}
        </View>

        <View style={styles.cardInfo}>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {item.titulo}
          </Text>
          <View style={styles.cardMetaRow}>
            <Text style={styles.cardMeta} numberOfLines={1}>
              {item.tipo || "Obra"}
              {item.ano ? ` • ${item.ano}` : ""}
            </Text>
            {nota > 0 && <Text style={styles.cardRating}>★ {nota}</Text>}
          </View>
        </View>
      </Pressable>
    );
  }

  const usuario = auth.getUser();
  const primeiroNome = (usuario?.nome || "Cinéfilo").split(" ")[0];

  return (
    <SafeAreaView style={styles.safe} edges={["bottom", "left", "right"]}>
      <View style={styles.topControls}>
        <View style={styles.actionRow}>
          <Text style={styles.greeting} numberOfLines={1}>
            Olá, {primeiroNome}
          </Text>

          <View style={styles.actionButtons}>
            <Pressable
              style={styles.smallBtn}
              onPress={() => navigation.navigate("Estatisticas")}
            >
              <Text style={styles.smallBtnText}>Estatísticas</Text>
            </Pressable>
            <Pressable style={styles.smallBtnGold} onPress={sortear}>
              <Text style={styles.smallBtnGoldText}>Sortear</Text>
            </Pressable>
            <Pressable style={styles.smallBtnGhost} onPress={() => auth.logout()}>
              <Text style={styles.smallBtnGhostText}>Sair</Text>
            </Pressable>
          </View>
        </View>

        <TextInput
          style={styles.searchInput}
          value={busca}
          onChangeText={setBusca}
          placeholder="Buscar por título..."
          placeholderTextColor={colors.textMuted}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          {TIPOS.map((tipo) => (
            <Pressable
              key={tipo}
              style={[
                styles.chip,
                tipoFiltro === tipo && styles.chipActive,
              ]}
              onPress={() => setTipoFiltro(tipo)}
            >
              <Text
                style={[
                  styles.chipText,
                  tipoFiltro === tipo && styles.chipTextActive,
                ]}
              >
                {tipo}
              </Text>
            </Pressable>
          ))}

          {generos.map((g) => {
            const idGen = Number(g.id_genero);
            const ativo = Number(generoFiltro) === idGen;
            return (
              <Pressable
                key={`g-${idGen}`}
                style={[styles.chip, ativo && styles.chipActive]}
                onPress={() => setGeneroFiltro(ativo ? null : idGen)}
              >
                <Text
                  style={[styles.chipText, ativo && styles.chipTextActive]}
                >
                  {g.nome || g.nome_genero}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {carregando ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.gold} />
          <Text style={styles.centerText}>Carregando catálogo...</Text>
        </View>
      ) : erro ? (
        <View style={styles.center}>
          <Text style={styles.errorTitle}>Não foi possível carregar</Text>
          <Text style={styles.centerText}>{erro}</Text>
          <Pressable style={styles.retryBtn} onPress={() => carregar(false)}>
            <Text style={styles.retryBtnText}>Tentar de novo</Text>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={obrasFiltradas}
          keyExtractor={(item) => String(item.id_obra)}
          renderItem={renderCard}
          numColumns={2}
          columnWrapperStyle={styles.gridRow}
          contentContainerStyle={styles.listContent}
          refreshing={atualizando}
          onRefresh={aoPuxar}
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>Nenhuma obra encontrada</Text>
              <Text style={styles.centerText}>
                Ajuste os filtros ou toque em "+ Nova" para cadastrar um título.
              </Text>
            </View>
          }
        />
      )}

      {/* Modal da Roleta */}
      <Modal
        visible={modalRoleta}
        transparent
        animationType="fade"
        onRequestClose={() => setModalRoleta(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <Text style={styles.modalTitle}>Sugestão da Roleta</Text>

            {sorteada ? (
              <>
                <PosterImage
                  path={sorteada.posterPath}
                  style={styles.modalPoster}
                />
                <Text style={styles.modalObraTitle}>{sorteada.titulo}</Text>
                <Text style={styles.centerText}>
                  {sorteada.tipo || "Obra"}
                  {sorteada.ano ? ` • ${sorteada.ano}` : ""}
                </Text>

                <Pressable
                  style={styles.modalPrimaryBtn}
                  onPress={() => {
                    setModalRoleta(false);
                    navigation.navigate("DetalhesObra", {
                      obraId: sorteada.id_obra,
                      titulo: sorteada.titulo,
                    });
                  }}
                >
                  <Text style={styles.modalPrimaryBtnText}>Ver Detalhes</Text>
                </Pressable>

                <Pressable style={styles.modalSecondaryBtn} onPress={sortear}>
                  <Text style={styles.modalSecondaryBtnText}>Sortear outra</Text>
                </Pressable>
              </>
            ) : (
              <Text style={[styles.centerText, { marginVertical: 16 }]}>
                Nenhuma obra disponível para sortear com o filtro atual.
              </Text>
            )}

            <Pressable
              style={styles.modalCloseBtn}
              onPress={() => setModalRoleta(false)}
            >
              <Text style={styles.modalCloseText}>Fechar</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  topControls: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 8,
    backgroundColor: colors.bg,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
  },
  actionRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
    gap: 8,
  },
  greeting: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "600",
    flex: 1,
  },
  actionButtons: {
    flexDirection: "row",
    gap: 6,
  },
  smallBtn: {
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  smallBtnText: { color: colors.text, fontSize: 12, fontWeight: "600" },
  smallBtnGold: {
    backgroundColor: "rgba(229, 184, 75, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(229, 184, 75, 0.5)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  smallBtnGoldText: { color: colors.gold, fontSize: 12, fontWeight: "700" },
  smallBtnGhost: {
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  smallBtnGhostText: { color: colors.textSecondary, fontSize: 12 },
  searchInput: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    color: colors.text,
    fontSize: 14,
    marginBottom: 10,
  },
  chipsRow: {
    gap: 6,
    paddingBottom: 4,
  },
  chip: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: { color: colors.textSecondary, fontSize: 12, fontWeight: "600" },
  chipTextActive: { color: colors.text },
  listContent: {
    padding: 14,
    paddingBottom: 28,
  },
  gridRow: {
    justifyContent: "space-between",
    marginBottom: 14,
  },
  card: {
    width: "48%",
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 10,
    overflow: "hidden",
  },
  posterWrapper: {
    position: "relative",
  },
  poster: {
    width: "100%",
    height: 225,
  },
  statusBadge: {
    position: "absolute",
    top: 8,
    left: 8,
    backgroundColor: "rgba(13, 11, 14, 0.88)",
    borderWidth: 1,
    borderColor: colors.primary,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    maxWidth: "85%",
  },
  statusBadgeText: {
    color: "#F3D7DD",
    fontSize: 10,
    fontWeight: "700",
  },
  cardInfo: {
    padding: 10,
    gap: 5,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 18,
  },
  cardMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 4,
  },
  cardMeta: {
    color: colors.textSecondary,
    fontSize: 11,
    flex: 1,
  },
  cardRating: {
    color: colors.gold,
    fontSize: 11,
    fontWeight: "700",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 10,
  },
  centerText: {
    color: colors.textSecondary,
    fontSize: 13,
    textAlign: "center",
  },
  errorTitle: {
    color: "#FCA5A5",
    fontSize: 16,
    fontWeight: "bold",
  },
  retryBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 6,
  },
  retryBtnText: { color: colors.text, fontWeight: "700" },
  emptyBox: {
    alignItems: "center",
    paddingVertical: 48,
    paddingHorizontal: 20,
    gap: 8,
  },
  emptyTitle: { color: colors.text, fontSize: 16, fontWeight: "700" },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.78)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  modalBox: {
    width: "100%",
    maxWidth: 340,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 18,
    alignItems: "center",
  },
  modalTitle: {
    color: colors.gold,
    fontSize: 17,
    fontWeight: "bold",
    marginBottom: 14,
  },
  modalPoster: {
    width: 150,
    height: 225,
    borderRadius: 8,
    marginBottom: 12,
  },
  modalObraTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 4,
  },
  modalPrimaryBtn: {
    width: "100%",
    backgroundColor: colors.primary,
    paddingVertical: 11,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 14,
  },
  modalPrimaryBtnText: { color: colors.text, fontWeight: "700" },
  modalSecondaryBtn: {
    width: "100%",
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 8,
  },
  modalSecondaryBtnText: { color: colors.text, fontWeight: "600" },
  modalCloseBtn: {
    marginTop: 12,
    paddingVertical: 6,
  },
  modalCloseText: { color: colors.textSecondary, fontSize: 13 },
});