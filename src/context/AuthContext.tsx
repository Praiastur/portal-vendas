"use client";

import {
  createContext,
  useState,
  useEffect,
  useContext,
  useCallback,
  useRef,
} from "react";
import Cookies from "js-cookie";
import { useRouter } from "next/navigation";
import type { AxiosError, InternalAxiosRequestConfig } from "axios";
import api from "../service/api";
import { ModalReLogin } from "@/components/ModalReLogin";

interface User {
  id: number;
  nome: string;
  email: string;
  role: "ADMIN" | "SUPERVISOR" | "VENDEDOR";
  telefone?: string;
  sub?: string; // O ID do usuário que vem do token (subject)
  // Às vezes mapeamos para id também
}

interface AuthContextType {
  signIn: (data: { email: string; password: string }) => Promise<User>;
  signOut: () => void;
  user: User | null;
  isAuthenticated: boolean;
}

type ConfigRepetivel = InternalAxiosRequestConfig & { _repetida?: boolean };

type RequisicaoPendente = {
  config: ConfigRepetivel;
  resolve: (valor: unknown) => void;
  reject: (motivo: unknown) => void;
  erro: AxiosError;
};

const AuthContext = createContext({} as AuthContextType);

// Validade do token (claim exp). O cookie passa a vencer junto com o token, pra
// o portal não "parecer logado" com um token que o servidor já recusa.
function expiracaoDoToken(token: string): Date | undefined {
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const payload = JSON.parse(atob(base64));
    return payload?.exp ? new Date(payload.exp * 1000) : undefined;
  } catch {
    return undefined;
  }
}

function salvarSessao(token: string, userData?: User) {
  const expires = expiracaoDoToken(token) ?? 1;
  Cookies.set("token", token, { expires });

  const userJson = userData ? JSON.stringify(userData) : Cookies.get("user");
  if (userJson) Cookies.set("user", userJson, { expires });

  api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
}

function ehSessaoExpirada(erro: AxiosError) {
  const status = erro.response?.status;
  const data = erro.response?.data as { codigo?: string; message?: string } | undefined;

  if (status === 401) return true;
  if (status !== 403) return false;

  // 403 também é "sem permissão" (exigirRole): esse não desloga ninguém
  return (
    data?.codigo === "SESSAO_EXPIRADA" ||
    /token inv[aá]lido|expirad/i.test(String(data?.message || ""))
  );
}

// Interceptador registrado UMA vez, quando o módulo carrega (antes de qualquer
// página). Se ficasse num useEffect do AuthProvider, as requisições feitas no
// carregamento da página (efeitos dos filhos rodam antes) passariam sem ele.
const sessao: {
  temUsuario: () => boolean;
  aoExpirar: ((p: RequisicaoPendente) => void) | null;
} = {
  temUsuario: () => Boolean(Cookies.get("user")),
  aoExpirar: null,
};

// (em dev, o hot reload recarrega este módulo: remove o interceptador anterior)
const registro = globalThis as { __interceptorSessao?: number };
if (registro.__interceptorSessao !== undefined) {
  api.interceptors.response.eject(registro.__interceptorSessao);
}

registro.__interceptorSessao = api.interceptors.response.use(
  (response) => {
    // Token renovado pelo backend perto de vencer: troca sem o usuário perceber
    const novoToken = response.headers?.["x-novo-token"];
    if (novoToken) salvarSessao(String(novoToken));
    return response;
  },
  (error: AxiosError) => {
    const config = error.config as ConfigRepetivel | undefined;

    if (!config || config.url?.includes("/login")) {
      return Promise.reject(error);
    }

    if (
      !sessao.aoExpirar ||
      !sessao.temUsuario() ||
      config._repetida ||
      !ehSessaoExpirada(error)
    ) {
      return Promise.reject(error);
    }

    // Segura a requisição até o usuário entrar de novo pela janelinha
    const aoExpirar = sessao.aoExpirar;
    return new Promise((resolve, reject) => {
      aoExpirar({ config, resolve, reject, erro: error });
    });
  }
);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [reloginAberto, setReloginAberto] = useState(false);
  const router = useRouter();

  const userRef = useRef<User | null>(null);
  const filaRef = useRef<RequisicaoPendente[]>([]);

  useEffect(() => {
    userRef.current = user;
  }, [user]);

  // Função de SignOut otimizada
  const signOut = useCallback(() => {
    Cookies.remove("token");
    Cookies.remove("user");
    delete api.defaults.headers.common["Authorization"];
    setUser(null);
    router.push("/login");
  }, [router]);

  // Função de SignIn
  async function signIn({
    email,
    password,
  }: {
    email: string;
    password: string;
  }): Promise<User> {
    const response = await api.post("/api/auth-vendedor/login", {
      email,
      password,
    });

    const { token, vendedor, role } = response.data;

    const userData: User = {
      ...vendedor,
      role: role,
    };

    salvarSessao(token, userData);
    setUser(userData);
    return userData;
  }

  // Login pela janelinha (sessão expirou no meio do uso): entra de novo e
  // reenvia as requisições que tinham falhado, sem sair da tela.
  const reentrar = async (email: string, senha: string) => {
    const response = await api.post("/api/auth-vendedor/login", {
      email,
      password: senha,
    });

    const { token, vendedor, role } = response.data;
    const atual = userRef.current;

    if (atual && (Number(atual.id) !== Number(vendedor?.id) || atual.role !== role)) {
      throw new Error("Entre com a mesma conta que você estava usando.");
    }

    const userData: User = { ...vendedor, role };
    salvarSessao(token, userData);
    setUser(userData);
    setReloginAberto(false);

    const pendentes = filaRef.current;
    filaRef.current = [];
    pendentes.forEach((p) => {
      p.config._repetida = true;
      p.config.headers.Authorization = `Bearer ${token}`;
      api(p.config).then(p.resolve, p.reject);
    });
  };

  const cancelarRelogin = () => {
    const pendentes = filaRef.current;
    filaRef.current = [];
    pendentes.forEach((p) => p.reject(p.erro));
    setReloginAberto(false);
    signOut();
  };

  // Recupera a sessão ao dar F5 e liga o interceptador (módulo) a este provider
  useEffect(() => {
    const token = Cookies.get("token");
    const savedUser = Cookies.get("user");

    if (token && savedUser) {
      api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
      const salvo = JSON.parse(savedUser);
      userRef.current = salvo;
      setUser(salvo);
    }

    sessao.temUsuario = () => Boolean(userRef.current || Cookies.get("user"));
    sessao.aoExpirar = (pendente) => {
      filaRef.current.push(pendente);
      setReloginAberto(true);
    };

    return () => {
      sessao.aoExpirar = null;
    };
  }, []);

  return (
    <AuthContext.Provider
      value={{ signIn, signOut, user, isAuthenticated: !!user }}
    >
      {children}
      <ModalReLogin
        aberto={reloginAberto}
        emailAtual={user?.email}
        onEntrar={reentrar}
        onCancelar={cancelarRelogin}
      />
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
