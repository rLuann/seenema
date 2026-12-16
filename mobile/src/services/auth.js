const BASE64_CHARS =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function decodeBase64(input) {
  const str = input.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  let output = "";

  for (let i = 0; i < str.length; i += 4) {
    const e1 = BASE64_CHARS.indexOf(str[i]);
    const e2 = BASE64_CHARS.indexOf(str[i + 1]);
    const e3 = BASE64_CHARS.indexOf(str[i + 2]);
    const e4 = BASE64_CHARS.indexOf(str[i + 3]);

    if (e1 === -1 || e2 === -1) break;
    output += String.fromCharCode((e1 << 2) | (e2 >> 4));

    if (e3 !== -1) {
      output += String.fromCharCode(((e2 & 15) << 4) | (e3 >> 2));
      if (e4 !== -1) {
        output += String.fromCharCode(((e3 & 3) << 6) | e4);
      }
    }
  }

  return output;
}

function decodeJwtPayload(token) {
  try {
    const base64Url = token.split(".")[1];
    if (!base64Url) return null;

    const binary = decodeBase64(base64Url);
    const jsonPayload = decodeURIComponent(
      binary
        .split("")
        .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join("")
    );

    return JSON.parse(jsonPayload);
  } catch {
    return null;
  }
}

let sessionToken = null;
let sessionUser = null;
const listeners = new Set();

function notify() {
  for (const listener of listeners) {
    listener({ token: sessionToken, user: sessionUser });
  }
}

export const auth = {
  saveSession(token, userData = null) {
    sessionToken = token || null;

    const decoded = token ? decodeJwtPayload(token) || {} : {};
    const mergedUser = {
      id_usuario:
        userData?.id_usuario ??
        decoded.id_usuario ??
        decoded.id ??
        decoded.sub ??
        null,
      nome: userData?.nome ?? decoded.nome ?? "Cinéfilo",
      email: userData?.email ?? decoded.email ?? "",
      foto: userData?.foto ?? decoded.foto ?? null,
    };

    sessionUser = mergedUser;
    notify();
    return mergedUser;
  },

  getToken() {
    return sessionToken;
  },

  getUser() {
    return sessionUser;
  },

  getUserId() {
    return sessionUser?.id_usuario ? Number(sessionUser.id_usuario) : null;
  },

  isAuthenticated() {
    return Boolean(this.getToken() && this.getUserId());
  },

  logout() {
    sessionToken = null;
    sessionUser = null;
    notify();
  },

  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};