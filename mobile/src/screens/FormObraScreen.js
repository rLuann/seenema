import { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  Image,
  ActivityIndicator,
  Platform,
  StyleSheet,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { SafeAreaView } from "react-native-safe-area-context";
import { store } from "../services/store";
import { obraApi, generoApi, obraGeneroApi } from "../services/api";
import PosterImage from "../components/PosterImage";
import { colors } from "../theme/colors";

export default function FormObraScreen({ route, navigation }) {
  const obraId = route.params?.obraId ? Number(route.params.obraId) : null;
  const isEdit = Boolean(obraId);

  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [criandoGenero, setCriandoGenero] = useState(false);

  const [obraOriginal, setObraOriginal] = useState(null);
  const [generos, setGeneros] = useState([]);
  const [generosIds, setGenerosIds] = useState([]);
  const [novoGeneroNome, setNovoGeneroNome] = useState("");

  const [titulo, setTitulo] = useState("");
  const [tipo, setTipo] = useState("Filme");
  const [ano, setAno] = useState("");
  const [temporada, setTemporada] = useState("");
  const [episodios, setEpisodios] = useState("");
  const [sinopse, setSinopse] = useState("");
  const [novoPoster, setNovoPoster] = useState(null);

  const [erros, setErros] = useState({});
  const [erroGeral, setErroGeral] = useState(null);

  useEffect(() => {
    navigation.setOptions({ title: isEdit ? "Editar Obra" : "Nova Obra" });
  }, [isEdit, navigation]);

  useEffect(() => {
    async function init() {
      try {
        const obras = await store.hydrate();
        setGeneros(store.generos);

        if (isEdit) {
          const encontrada = obras.find((o) => o.id_obra === obraId);
          if (!encontrada) {
            setErroGeral("Obra não encontrada.");
            return;
          }
          setObraOriginal(encontrada);
          setTitulo(encontrada.titulo || "");
          setTipo(encontrada.tipo || "Filme");
          setAno(encontrada.ano ? String(encontrada.ano) : "");
          setTemporada(
            encontrada.num_temporada ? String(encontrada.num_temporada) : ""
          );
          setEpisodios(
            encontrada.num_episodios ? String(encontrada.num_episodios) : ""
          );
          setSinopse(encontrada.sinopse || "");
          setGenerosIds(encontrada.generos.map((g) => Number(g.id_genero)));
        }
      } catch (e) {
        setErroGeral(e.message);
      } finally {
        setCarregando(false);
      }
    }

    init();
  }, [isEdit, obraId]);

  function toggleGenero(idGen) {
    setGenerosIds((prev) =>
      prev.includes(idGen) ? prev.filter((id) => id !== idGen) : [...prev, idGen]
    );
  }

  async function criarNovoGenero() {
    const nome = novoGeneroNome.trim();
    if (!nome) return;

    setCriandoGenero(true);
    setErroGeral(null);
    try {
      const criado = await generoApi.criar(nome);
      const novoId = Number(criado?.genero?.id_genero ?? criado?.id_genero);
      await store.hydrate();
      setGeneros(store.generos);
      if (novoId) {
        setGenerosIds((prev) => (prev.includes(novoId) ? prev : [...prev, novoId]));
      }
      setNovoGeneroNome("");
    } catch (e) {
      setErroGeral(e.message);
    } finally {
      setCriandoGenero(false);
    }
  }

  async function escolherPoster() {
    const permissao = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permissao.granted) {
      setErroGeral("Permissão para acessar a galeria foi negada.");
      return;
    }

    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [2, 3],
      quality: 0.85,
    });

    if (!resultado.canceled && resultado.assets?.[0]) {
      setNovoPoster(resultado.assets[0]);
      setErroGeral(null);
    }
  }

  function validar() {
    const encontrados = {};
    if (!titulo.trim()) encontrados.titulo = "Informe o título.";
    if (!sinopse.trim()) encontrados.sinopse = "Informe a sinopse.";
    if (ano.trim()) {
      const anoNum = Number(ano);
      if (Number.isNaN(anoNum) || anoNum < 1888 || anoNum > 2035) {
        encontrados.ano = "Use um ano entre 1888 e 2035.";
      }
    }
    return encontrados;
  }

  async function anexarPoster(formData, asset) {
    const filename =
      asset.fileName || asset.uri.split("/").pop() || "poster.jpg";
    const match = /\.(\w+)$/.exec(filename);
    const ext = match ? match[1].toLowerCase() : "jpg";
    const mimeType =
      asset.mimeType || (ext === "jpg" ? "image/jpeg" : `image/${ext}`);

    if (Platform.OS === "web") {
      const resp = await fetch(asset.uri);
      const blob = await resp.blob();
      formData.append("poster", blob, filename);
    } else {
      formData.append("poster", {
        uri: asset.uri,
        name: filename,
        type: mimeType,
      });
    }
  }

  async function salvar() {
    const encontrados = validar();
    setErros(encontrados);
    setErroGeral(null);
    if (Object.keys(encontrados).length > 0) return;

    setEnviando(true);
    try {
      let payload;

      if (novoPoster) {
        payload = new FormData();
        payload.append("titulo", titulo.trim());
        payload.append("tipo", tipo);
        payload.append("sinopse", sinopse.trim());
        if (ano.trim()) payload.append("ano_lancamento", ano.trim());
        if (tipo === "Série" && temporada.trim()) {
          payload.append("num_temporada", temporada.trim());
        }
        if (tipo === "Série" && episodios.trim()) {
          payload.append("num_episodios", episodios.trim());
        }
        await anexarPoster(payload, novoPoster);
      } else {
        payload = {
          titulo: titulo.trim(),
          tipo,
          sinopse: sinopse.trim(),
          ...(isEdit && obraOriginal?.poster ? { poster: obraOriginal.poster } : {}),
          ...(ano.trim() ? { ano_lancamento: Number(ano) } : {}),
          ...(tipo === "Série" && temporada.trim()
            ? { num_temporada: Number(temporada) }
            : {}),
          ...(tipo === "Série" && episodios.trim()
            ? { num_episodios: Number(episodios) }
            : {}),
        };
      }

      if (isEdit) {
        await obraApi.atualizar(obraId, payload);

        const anteriores = new Set(
          (obraOriginal?.generos || []).map((g) => Number(g.id_genero))
        );
        const novos = new Set(generosIds);

        for (const idGen of generosIds) {
          if (!anteriores.has(idGen)) {
            await obraGeneroApi.vincular(obraId, idGen);
          }
        }
        for (const idGen of anteriores) {
          if (!novos.has(idGen)) {
            await obraGeneroApi.desvincular(obraId, idGen);
          }
        }
      } else {
        const criada = await obraApi.criar(payload);
        const novoId = Number(
          criada?.id_obra ?? criada?.obra?.id_obra ?? criada?.id
        );
        if (novoId) {
          for (const idGen of generosIds) {
            await obraGeneroApi.vincular(novoId, idGen);
          }
        }
      }

      navigation.goBack();
    } catch (e) {
      setErroGeral(e.message);
    } finally {
      setEnviando(false);
    }
  }

  if (carregando) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.gold} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["bottom", "left", "right"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.field}>
          <Text style={styles.label}>Título *</Text>
          <TextInput
            style={styles.input}
            value={titulo}
            onChangeText={setTitulo}
            placeholder="Ex.: Interestelar"
            placeholderTextColor={colors.textMuted}
          />
          {erros.titulo && <Text style={styles.errorText}>{erros.titulo}</Text>}
        </View>

        <View style={styles.row2}>
          <View style={[styles.field, { flex: 1 }]}>
            <Text style={styles.label}>Tipo *</Text>
            <View style={styles.tipoRow}>
              {["Filme", "Série"].map((opcao) => (
                <Pressable
                  key={opcao}
                  style={[
                    styles.tipoBtn,
                    tipo === opcao && styles.tipoBtnActive,
                  ]}
                  onPress={() => setTipo(opcao)}
                >
                  <Text
                    style={[
                      styles.tipoBtnText,
                      tipo === opcao && styles.tipoBtnTextActive,
                    ]}
                  >
                    {opcao}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={[styles.field, { width: 120 }]}>
            <Text style={styles.label}>Ano</Text>
            <TextInput
              style={styles.input}
              value={ano}
              onChangeText={setAno}
              placeholder="2026"
              placeholderTextColor={colors.textMuted}
              keyboardType="numeric"
              maxLength={4}
            />
            {erros.ano && <Text style={styles.errorText}>{erros.ano}</Text>}
          </View>
        </View>

        {tipo === "Série" && (
          <View style={styles.row2}>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={styles.label}>Temporada</Text>
              <TextInput
                style={styles.input}
                value={temporada}
                onChangeText={setTemporada}
                placeholder="Ex.: 1"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
              />
            </View>
            <View style={[styles.field, { flex: 1 }]}>
              <Text style={styles.label}>Nº de Episódios</Text>
              <TextInput
                style={styles.input}
                value={episodios}
                onChangeText={setEpisodios}
                placeholder="Ex.: 10"
                placeholderTextColor={colors.textMuted}
                keyboardType="numeric"
              />
            </View>
          </View>
        )}

        <View style={styles.field}>
          <Text style={styles.label}>Sinopse *</Text>
          <TextInput
            style={[styles.input, styles.textarea]}
            value={sinopse}
            onChangeText={setSinopse}
            placeholder="Descreva a obra..."
            placeholderTextColor={colors.textMuted}
            multiline
            textAlignVertical="top"
          />
          {erros.sinopse && (
            <Text style={styles.errorText}>{erros.sinopse}</Text>
          )}
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Pôster / Capa (opcional)</Text>
          <View style={styles.posterRow}>
            {novoPoster ? (
              <Image
                source={{ uri: novoPoster.uri }}
                style={styles.previewPoster}
              />
            ) : isEdit ? (
              <PosterImage
                path={obraOriginal?.posterPath}
                style={styles.previewPoster}
              />
            ) : null}

            <View style={styles.posterActions}>
              <Pressable style={styles.secondaryBtn} onPress={escolherPoster}>
                <Text style={styles.secondaryBtnText}>Escolher da galeria</Text>
              </Pressable>
              {novoPoster && (
                <Pressable onPress={() => setNovoPoster(null)}>
                  <Text style={styles.removePosterText}>Remover seleção</Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Gêneros</Text>
          <View style={styles.genresWrap}>
            {generos.map((g) => {
              const idGen = Number(g.id_genero);
              const selecionado = generosIds.includes(idGen);
              return (
                <Pressable
                  key={idGen}
                  style={[
                    styles.genreChip,
                    selecionado && styles.genreChipActive,
                  ]}
                  onPress={() => toggleGenero(idGen)}
                >
                  <Text
                    style={[
                      styles.genreChipText,
                      selecionado && styles.genreChipTextActive,
                    ]}
                  >
                    {g.nome || g.nome_genero}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.inlineCreate}>
            <TextInput
              style={[styles.input, { flex: 1 }]}
              value={novoGeneroNome}
              onChangeText={setNovoGeneroNome}
              placeholder="Novo gênero (ex.: Suspense)"
              placeholderTextColor={colors.textMuted}
            />
            <Pressable
              style={styles.secondaryBtn}
              onPress={criarNovoGenero}
              disabled={criandoGenero}
            >
              <Text style={styles.secondaryBtnText}>
                {criandoGenero ? "..." : "Criar"}
              </Text>
            </Pressable>
          </View>
        </View>

        {erroGeral && <Text style={styles.errorBox}>{erroGeral}</Text>}

        <Pressable
          style={[styles.submitBtn, enviando && { opacity: 0.65 }]}
          onPress={salvar}
          disabled={enviando}
        >
          {enviando ? (
            <ActivityIndicator color={colors.text} />
          ) : (
            <Text style={styles.submitBtnText}>
              {isEdit ? "Salvar Alterações" : "Cadastrar Obra"}
            </Text>
          )}
        </Pressable>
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
  },
  content: { padding: 18, paddingBottom: 42 },
  field: { marginBottom: 16 },
  label: { color: colors.textSecondary, fontSize: 13, marginBottom: 6 },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 15,
  },
  textarea: { minHeight: 100 },
  row2: { flexDirection: "row", gap: 12 },
  tipoRow: { flexDirection: "row", gap: 8 },
  tipoBtn: {
    flex: 1,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 8,
    paddingVertical: 11,
    alignItems: "center",
  },
  tipoBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  tipoBtnText: { color: colors.textSecondary, fontWeight: "600" },
  tipoBtnTextActive: { color: colors.text },
  posterRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  previewPoster: { width: 80, height: 120, borderRadius: 8 },
  posterActions: { flex: 1, gap: 8, alignItems: "flex-start" },
  removePosterText: { color: "#FCA5A5", fontSize: 12 },
  genresWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  genreChip: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  genreChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  genreChipText: { color: colors.textSecondary, fontSize: 13 },
  genreChipTextActive: { color: colors.text, fontWeight: "600" },
  inlineCreate: { flexDirection: "row", gap: 8, marginTop: 12 },
  secondaryBtn: {
    backgroundColor: colors.cardElevated,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    justifyContent: "center",
  },
  secondaryBtnText: { color: colors.text, fontWeight: "600", fontSize: 13 },
  errorText: { color: "#FCA5A5", fontSize: 12, marginTop: 5 },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: "rgba(220, 38, 38, 0.45)",
    color: "#FCA5A5",
    padding: 10,
    borderRadius: 8,
    fontSize: 13,
    marginBottom: 14,
  },
  submitBtn: {
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 6,
  },
  submitBtnText: { color: colors.text, fontSize: 15, fontWeight: "bold" },
});