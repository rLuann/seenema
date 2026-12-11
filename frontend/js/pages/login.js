import { authApi, usuarioApi } from "../api.js";
import { auth } from "../auth.js";

// Se já estiver logado, redireciona direto para a vitrine
if (auth.isAuthenticated()) {
  window.location.href = "./index.html";
}

const tabs = document.querySelectorAll(".auth-tab");
const formLogin = document.getElementById("form-login");
const formCadastro = document.getElementById("form-cadastro");
const feedbackEl = document.getElementById("auth-feedback");

const inputFoto = document.getElementById("cadastro-foto");
const avatarPreview = document.getElementById("avatar-preview");
const avatarFilename = document.getElementById("avatar-filename");

function showFeedback(message, type = "error") {
  feedbackEl.textContent = message;
  feedbackEl.className = `auth-feedback visible ${type}`;
}

function clearFeedback() {
  feedbackEl.textContent = "";
  feedbackEl.className = "auth-feedback";
}

function setLoading(button, isLoading, defaultText, loadingText) {
  button.disabled = isLoading;
  button.textContent = isLoading ? loadingText : defaultText;
}

/* 1. Alternância entre Abas (Entrar / Criar Conta) */
tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    clearFeedback();
    tabs.forEach((t) => {
      t.classList.remove("active");
      t.setAttribute("aria-selected", "false");
    });

    tab.classList.add("active");
    tab.setAttribute("aria-selected", "true");

    const target = tab.dataset.tab;
    if (target === "login") {
      formLogin.classList.remove("hidden");
      formCadastro.classList.add("hidden");
    } else {
      formCadastro.classList.remove("hidden");
      formLogin.classList.add("hidden");
    }
  });
});

/* 2. Mostrar / Ocultar Senha */
document.querySelectorAll(".toggle-password").forEach((btn) => {
  btn.addEventListener("click", () => {
    const input = document.getElementById(btn.dataset.target);
    if (!input) return;

    const isPassword = input.type === "password";
    input.type = isPassword ? "text" : "password";
    btn.textContent = isPassword ? "Ocultar" : "Mostrar";
  });
});

/* 3. Pré-visualização da Foto de Perfil */
inputFoto.addEventListener("change", () => {
  const file = inputFoto.files?.[0];
  if (!file) {
    avatarPreview.innerHTML = "🎬";
    avatarFilename.textContent = "JPG, PNG ou WEBP";
    return;
  }

  avatarFilename.textContent = file.name;
  const reader = new FileReader();
  reader.onload = (e) => {
    avatarPreview.innerHTML = `<img src="${e.target.result}" alt="Prévia do avatar" />`;
  };
  reader.readAsDataURL(file);
});

/* 4. Envio do Formulário de Login */
formLogin.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearFeedback();

  const email = document.getElementById("login-email").value.trim();
  const senha = document.getElementById("login-senha").value;

  if (!email || !senha) {
    showFeedback("Preencha seu e-mail e senha para entrar.");
    return;
  }

  const btnLogin = document.getElementById("btn-login");
  setLoading(btnLogin, true, "Entrar na Sessão", "Entrando...");

  try {
    const resposta = await authApi.login(email, senha);
    auth.saveSession(resposta.token, resposta.usuario);

    showFeedback("Login realizado! Abrindo sua sala de cinema...", "success");
    setTimeout(() => {
      window.location.href = "./index.html";
    }, 500);
  } catch (err) {
    showFeedback(err.message || "E-mail ou senha inválidos.");
  } finally {
    setLoading(btnLogin, false, "Entrar na Sessão", "Entrando...");
  }
});

/* 5. Envio do Formulário de Cadastro (com Login Automático) */
formCadastro.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearFeedback();

  const nome = document.getElementById("cadastro-nome").value.trim();
  const email = document.getElementById("cadastro-email").value.trim();
  const senha = document.getElementById("cadastro-senha").value;
  const confirmarSenha = document.getElementById("cadastro-confirmar-senha").value;
  const arquivoFoto = inputFoto.files?.[0] || null;

  if (!nome || !email || !senha) {
    showFeedback("Preencha nome, e-mail e senha.");
    return;
  }

  if (senha.length < 6) {
    showFeedback("A senha deve ter pelo menos 6 caracteres.");
    return;
  }

  if (senha !== confirmarSenha) {
    showFeedback("As senhas digitadas não coincidem.");
    return;
  }

  const btnCadastro = document.getElementById("btn-cadastro");
  setLoading(btnCadastro, true, "Criar Conta e Entrar", "Criando conta...");

  try {
    let payload;
    if (arquivoFoto) {
      payload = new FormData();
      payload.append("nome", nome);
      payload.append("email", email);
      payload.append("senha", senha);
      // Nota: ajuste "foto" caso o upload.single(...) do multer no backend use outro nome de campo
      payload.append("foto", arquivoFoto);
    } else {
      payload = { nome, email, senha };
    }

    const novoUsuario = await usuarioApi.cadastrar(payload);

    // Autentica automaticamente logo após criar a conta no PostgreSQL
    const loginRes = await authApi.login(email, senha);
    auth.saveSession(loginRes.token, loginRes.usuario || novoUsuario);

    showFeedback("Conta criada com sucesso! Bem-vindo ao SEEnema.", "success");
    setTimeout(() => {
      window.location.href = "./index.html";
    }, 600);
  } catch (err) {
    showFeedback(err.message || "Não foi possível concluir o cadastro.");
  } finally {
    setLoading(btnCadastro, false, "Criar Conta e Entrar", "Criando conta...");
  }
});