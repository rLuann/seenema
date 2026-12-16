import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  ActivityIndicator,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  StyleSheet,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { authApi, usuarioApi } from "../services/api";
import { auth } from "../services/auth";
import { colors } from "../theme/colors";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LoginScreen() {
  const [modo, setModo] = useState("login"); // "login" | "cadastro"
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erros, setErros] = useState({});
  const [erroGeral, setErroGeral] = useState(null);
  const [aviso, setAviso] = useState(null);
  const [enviando, setEnviando] = useState(false);

  const isCadastro = modo === "cadastro";

  function trocarModo(novoModo) {
    setModo(novoModo);
    setErros({});
    setErroGeral(null);
    setAviso(null);
  }

  function validar() {
    const encontrados = {};
    if (isCadastro && nome.trim().length < 2) {
      encontrados.nome = "Informe seu nome (mínimo 2 letras).";
    }
    if (!EMAIL_REGEX.test(email.trim())) {
      encontrados.email = "Informe um e-mail válido.";
    }
    if (!senha || (isCadastro && senha.length < 4)) {
      encontrados.senha = isCadastro
        ? "A senha precisa ter pelo menos 4 caracteres."
        : "Digite sua senha.";
    }
    return encontrados;
  }

  async function enviar() {
    const encontrados = validar();
    setErros(encontrados);
    setErroGeral(null);
    setAviso(null);
    if (Object.keys(encontrados).length > 0) return;

    setEnviando(true);
    try {
      if (isCadastro) {
        const criado = await usuarioApi.cadastrar({
          nome: nome.trim(),
          email: email.trim(),
          senha,
        });

        const tokenCriado = criado?.token ?? criado?.accessToken;
        if (tokenCriado) {
          const userData = criado?.usuario ?? criado?.user ?? criado?.dados ?? null;
          auth.saveSession(tokenCriado, userData);
          return;
        }

        // Tenta entrar automaticamente após o cadastro
        try {
          const loginResp = await authApi.login(email.trim(), senha);
          const token = loginResp?.token ?? loginResp?.accessToken;
          if (token) {
            const userData =
              loginResp?.usuario ?? loginResp?.user ?? loginResp?.dados ?? null;
            auth.saveSession(token, userData);
            return;
          }
        } catch {
          // Se precisar entrar manualmente, muda para aba login
        }

        setModo("login");
        setSenha("");
        setAviso("Conta criada! Entre com seu e-mail e senha.");
        return;
      }

      const resp = await authApi.login(email.trim(), senha);
      const token = resp?.token ?? resp?.accessToken;
      if (!token) {
        throw new Error("A API não retornou um token de acesso.");
      }

      const userData = resp?.usuario ?? resp?.user ?? resp?.dados ?? null;
      auth.saveSession(token, userData);

      if (!auth.isAuthenticated()) {
        auth.logout();
        throw new Error(
          "Não foi possível identificar o ID do usuário na resposta do login."
        );
      }
    } catch (e) {
      setErroGeral(e.message);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Text style={styles.logo}>SEEnema</Text>
            <Text style={styles.subtitle}>
              Seu catálogo pessoal de filmes e séries
            </Text>
          </View>

          <View style={styles.card}>
            <View style={styles.tabs}>
              <Pressable
                style={[styles.tab, !isCadastro && styles.tabActive]}
                onPress={() => trocarModo("login")}
              >
                <Text
                  style={[styles.tabText, !isCadastro && styles.tabTextActive]}
                >
                  Entrar
                </Text>
              </Pressable>
              <Pressable
                style={[styles.tab, isCadastro && styles.tabActive]}
                onPress={() => trocarModo("cadastro")}
              >
                <Text
                  style={[styles.tabText, isCadastro && styles.tabTextActive]}
                >
                  Criar Conta
                </Text>
              </Pressable>
            </View>

            {isCadastro && (
              <View style={styles.field}>
                <Text style={styles.label}>Nome</Text>
                <TextInput
                  style={styles.input}
                  value={nome}
                  onChangeText={setNome}
                  placeholder="Seu nome"
                  placeholderTextColor={colors.textMuted}
                />
                {erros.nome && <Text style={styles.errorText}>{erros.nome}</Text>}
              </View>
            )}

            <View style={styles.field}>
              <Text style={styles.label}>E-mail</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="seu@email.com"
                placeholderTextColor={colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
              {erros.email && (
                <Text style={styles.errorText}>{erros.email}</Text>
              )}
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Senha</Text>
              <TextInput
                style={styles.input}
                value={senha}
                onChangeText={setSenha}
                placeholder="••••••••"
                placeholderTextColor={colors.textMuted}
                secureTextEntry
                autoCapitalize="none"
              />
              {erros.senha && (
                <Text style={styles.errorText}>{erros.senha}</Text>
              )}
            </View>

            {aviso && <Text style={styles.successBox}>{aviso}</Text>}
            {erroGeral && <Text style={styles.errorBox}>{erroGeral}</Text>}

            <Pressable
              style={[styles.button, enviando && styles.buttonDisabled]}
              onPress={enviar}
              disabled={enviando}
            >
              {enviando ? (
                <ActivityIndicator color={colors.text} />
              ) : (
                <Text style={styles.buttonText}>
                  {isCadastro ? "Cadastrar" : "Entrar"}
                </Text>
              )}
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  container: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
  },
  header: {
    alignItems: "center",
    marginBottom: 28,
  },
  logo: {
    fontSize: 38,
    fontWeight: "bold",
    color: colors.primary,
    letterSpacing: 1.5,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginTop: 6,
  },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 20,
  },
  tabs: {
    flexDirection: "row",
    backgroundColor: colors.bg,
    borderRadius: 10,
    padding: 4,
    marginBottom: 18,
  },
  tab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: "center",
  },
  tabActive: {
    backgroundColor: colors.primary,
  },
  tabText: {
    color: colors.textSecondary,
    fontWeight: "600",
    fontSize: 14,
  },
  tabTextActive: {
    color: colors.text,
  },
  field: {
    marginBottom: 14,
  },
  label: {
    color: colors.textSecondary,
    fontSize: 13,
    marginBottom: 6,
  },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.borderSubtle,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: colors.text,
    fontSize: 15,
  },
  errorText: {
    color: "#FCA5A5",
    fontSize: 12,
    marginTop: 5,
  },
  errorBox: {
    backgroundColor: colors.dangerBg,
    borderWidth: 1,
    borderColor: "rgba(220, 38, 38, 0.45)",
    color: "#FCA5A5",
    padding: 10,
    borderRadius: 8,
    fontSize: 13,
    marginBottom: 12,
  },
  successBox: {
    backgroundColor: "rgba(34, 197, 94, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(34, 197, 94, 0.45)",
    color: "#86EFAC",
    padding: 10,
    borderRadius: 8,
    fontSize: 13,
    marginBottom: 12,
  },
  button: {
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 4,
  },
  buttonDisabled: {
    opacity: 0.65,
  },
  buttonText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "bold",
  },
});