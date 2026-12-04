"use client";

import { useState } from "react";
import { Lock, Loader2, Eye, EyeOff } from "lucide-react";

// Aparece por cima da tela quando a sessão vence no meio do uso.
// O que o vendedor estava fazendo (ex.: uma venda preenchida) continua na tela;
// depois de entrar de novo, a ação que falhou é reenviada automaticamente.
export function ModalReLogin({
  aberto,
  emailAtual,
  onEntrar,
  onCancelar,
}: {
  aberto: boolean;
  emailAtual?: string;
  onEntrar: (email: string, senha: string) => Promise<void>;
  onCancelar: () => void;
}) {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState("");

  if (!aberto) return null;

  const emailUsado = emailAtual || email;

  const entrar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailUsado || !senha) {
      setErro("Informe e-mail e senha.");
      return;
    }

    setCarregando(true);
    setErro("");
    try {
      await onEntrar(emailUsado, senha);
      setSenha("");
    } catch (error: unknown) {
      const msg =
        (error as { response?: { data?: { message?: string } }; message?: string })
          ?.response?.data?.message ||
        (error as Error)?.message ||
        "Não foi possível entrar.";
      setErro(msg);
    } finally {
      setCarregando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <form
        onSubmit={entrar}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4"
      >
        <div className="flex items-center gap-3">
          <div className="bg-amber-100 p-2.5 rounded-full">
            <Lock className="h-5 w-5 text-amber-700" />
          </div>
          <div>
            <h2 className="font-bold text-gray-900">Sua sessão expirou</h2>
            <p className="text-xs text-gray-500">
              Entre de novo para continuar. Nada do que você preencheu foi perdido.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-bold text-gray-800">E-mail</label>
          <input
            type="email"
            value={emailUsado}
            onChange={(e) => setEmail(e.target.value)}
            readOnly={Boolean(emailAtual)}
            className="w-full px-4 py-2.5 rounded-lg border border-gray-300 text-gray-900 read-only:bg-gray-100 read-only:text-gray-600 outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex flex-col gap-1">
          <label className="text-sm font-bold text-gray-800">Senha</label>
          <div className="relative">
            <input
              type={mostrarSenha ? "text" : "password"}
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              autoFocus
              autoComplete="current-password"
              className="w-full px-4 py-2.5 pr-11 rounded-lg border border-gray-300 text-gray-900 outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="button"
              onClick={() => setMostrarSenha((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
              aria-label="Mostrar senha"
            >
              {mostrarSenha ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {erro && <p className="text-sm text-red-600">{erro}</p>}

        <button
          type="submit"
          disabled={carregando}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 font-bold text-white hover:bg-blue-700 disabled:opacity-70"
        >
          {carregando && <Loader2 className="h-4 w-4 animate-spin" />}
          Entrar e continuar
        </button>

        <button
          type="button"
          onClick={onCancelar}
          disabled={carregando}
          className="w-full text-center text-xs text-gray-400 hover:text-red-500 hover:underline"
        >
          Sair (o que não foi salvo será perdido)
        </button>
      </form>
    </div>
  );
}
