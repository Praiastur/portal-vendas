"use client";

// Lista de propostas por link. Vendedor vê as suas, supervisor as da agência,
// admin todas. Ações (editar, novo link, cancelar, finalizar) só para quem criou.

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Plus, RefreshCw, Pencil, Link2, XCircle, CheckCircle2, AlertTriangle } from "lucide-react";

import api from "@/service/api";
import { useAuth } from "@/context/AuthContext";
import { LinkGerado } from "./LinkGerado";

type Proposta = {
  id: number;
  status: "AGUARDANDO_CLIENTE" | "EXPIRADA" | "PREENCHIDA" | "CONVERTENDO" | "CONVERTIDA" | "CANCELADA";
  identificacao: string | null;
  plano: string;
  valorTotal: string;
  nomeTitular: string | null;
  nomeVendedor: string | null;
  numeroContrato: string | null;
  expiraEm: string;
  criadoEm: string;
  preenchidaEm: string | null;
  souDono: boolean;
  bloqueio: string | null;
};

const STATUS_INFO: Record<Proposta["status"], { label: string; cor: string }> = {
  AGUARDANDO_CLIENTE: { label: "Aguardando cliente", cor: "bg-amber-100 text-amber-800 border-amber-200" },
  EXPIRADA: { label: "Link expirado", cor: "bg-gray-100 text-gray-700 border-gray-200" },
  PREENCHIDA: { label: "Cliente preencheu", cor: "bg-blue-100 text-blue-800 border-blue-200" },
  CONVERTENDO: { label: "Finalizando...", cor: "bg-indigo-100 text-indigo-800 border-indigo-200" },
  CONVERTIDA: { label: "Venda registrada", cor: "bg-green-100 text-green-800 border-green-200" },
  CANCELADA: { label: "Cancelada", cor: "bg-red-50 text-red-700 border-red-200" },
};

const FILTROS = [
  { valor: "ABERTAS", label: "Em andamento" },
  { valor: "PREENCHIDA", label: "Para revisar" },
  { valor: "CONVERTIDA", label: "Finalizadas" },
  { valor: "TODAS", label: "Todas" },
];

function formatarMoeda(valor: unknown) {
  const n = Number(valor || 0);
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    Number.isFinite(n) ? n : 0
  );
}

function formatarData(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function PropostasPage() {
  const { user } = useAuth();
  const [propostas, setPropostas] = useState<Proposta[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [filtro, setFiltro] = useState("ABERTAS");
  const [acaoEmAndamento, setAcaoEmAndamento] = useState<number | null>(null);
  const [linkGerado, setLinkGerado] = useState<{ token: string; expiraEm: string } | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const { data } = await api.get("/api/propostas");
      setPropostas(data.data || []);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Não foi possível carregar as propostas.");
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const filtradas = useMemo(() => {
    if (filtro === "TODAS") return propostas;
    if (filtro === "ABERTAS") {
      return propostas.filter((p) =>
        ["AGUARDANDO_CLIENTE", "EXPIRADA", "PREENCHIDA", "CONVERTENDO"].includes(p.status)
      );
    }
    return propostas.filter((p) => p.status === filtro);
  }, [propostas, filtro]);

  const novoLink = async (p: Proposta) => {
    if (
      p.status === "AGUARDANDO_CLIENTE" &&
      !window.confirm("Gerar um novo link? O link enviado antes vai parar de funcionar.")
    ) {
      return;
    }

    setAcaoEmAndamento(p.id);
    try {
      const { data } = await api.post(`/api/propostas/${p.id}/novo-link`);
      setLinkGerado({ token: data.data.token, expiraEm: data.data.expiraEm });
      carregar();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Não foi possível gerar o link.");
    } finally {
      setAcaoEmAndamento(null);
    }
  };

  const cancelar = async (p: Proposta) => {
    if (!window.confirm(`Cancelar a proposta #${p.id}? O link deixa de funcionar.`)) return;

    setAcaoEmAndamento(p.id);
    try {
      await api.post(`/api/propostas/${p.id}/cancelar`);
      toast.success("Proposta cancelada.");
      carregar();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Não foi possível cancelar.");
    } finally {
      setAcaoEmAndamento(null);
    }
  };

  const mostrarVendedor = user?.role === "ADMIN" || user?.role === "SUPERVISOR";

  return (
    <div className="min-h-screen bg-gray-50">
      <main className="max-w-5xl mx-auto px-4 py-6">
        <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
          <div>
            <h1 className="text-xl font-bold text-gray-800">Propostas por link</h1>
            <p className="text-sm text-gray-500">
              O cliente preenche os dados pelo link; você revisa e finaliza a venda.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={carregar}
              className="p-2.5 rounded-xl border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"
              title="Atualizar"
            >
              <RefreshCw className={`h-4 w-4 ${carregando ? "animate-spin" : ""}`} />
            </button>
            <Link
              href="/propostas/nova"
              className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" /> Nova proposta
            </Link>
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto mb-4">
          {FILTROS.map((f) => (
            <button
              key={f.valor}
              onClick={() => setFiltro(f.valor)}
              className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium border ${
                filtro === f.valor
                  ? "bg-gray-900 text-white border-gray-900"
                  : "bg-white text-gray-700 border-gray-200"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {carregando && propostas.length === 0 ? (
          <div className="text-center text-gray-500 py-16">Carregando...</div>
        ) : filtradas.length === 0 ? (
          <div className="text-center p-10 border-2 border-dashed rounded-xl text-gray-400">
            Nenhuma proposta aqui.
          </div>
        ) : (
          <div className="space-y-3">
            {filtradas.map((p) => {
              const info = STATUS_INFO[p.status];
              const ocupado = acaoEmAndamento === p.id;
              const titulo = p.nomeTitular || p.identificacao || `Proposta #${p.id}`;

              return (
                <div key={p.id} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4">
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <div className="font-bold text-gray-900">{titulo}</div>
                      {p.nomeTitular && p.identificacao && (
                        <div className="text-xs text-gray-500">{p.identificacao}</div>
                      )}
                      <div className="text-sm text-gray-700 mt-1">
                        #{p.id} · Plano {p.plano} · {formatarMoeda(p.valorTotal)}
                      </div>
                      {mostrarVendedor && p.nomeVendedor && (
                        <div className="text-xs text-gray-500 mt-0.5">Vendedor: {p.nomeVendedor}</div>
                      )}
                    </div>
                    <div className="text-right">
                      <span className={`inline-block rounded-full border px-3 py-1 text-xs font-bold ${info.cor}`}>
                        {info.label}
                      </span>
                      <div className="text-[11px] text-gray-500 mt-1">
                        {p.status === "AGUARDANDO_CLIENTE" && <>Link vale até {formatarData(p.expiraEm)}</>}
                        {p.status === "PREENCHIDA" && <>Preenchida em {formatarData(p.preenchidaEm)}</>}
                        {p.status === "CONVERTIDA" && p.numeroContrato && <>Contrato {p.numeroContrato}</>}
                        {["EXPIRADA", "CANCELADA"].includes(p.status) && <>Criada em {formatarData(p.criadoEm)}</>}
                      </div>
                    </div>
                  </div>

                  {p.bloqueio && p.status === "PREENCHIDA" && (
                    <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>
                        <b>Bloqueada:</b> {p.bloqueio}
                      </span>
                    </div>
                  )}

                  {p.souDono && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {p.status === "PREENCHIDA" && !p.bloqueio && (
                        <Link
                          href={`/venda?proposta=${p.id}`}
                          className="flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-xs font-bold text-white hover:bg-green-700"
                        >
                          <CheckCircle2 className="h-4 w-4" /> Revisar e finalizar venda
                        </Link>
                      )}

                      {p.status === "AGUARDANDO_CLIENTE" && (
                        <Link
                          href={`/propostas/nova?id=${p.id}`}
                          className="flex items-center gap-1.5 rounded-lg border border-gray-300 px-3 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50"
                        >
                          <Pencil className="h-4 w-4" /> Editar condições
                        </Link>
                      )}

                      {["AGUARDANDO_CLIENTE", "EXPIRADA"].includes(p.status) && (
                        <button
                          onClick={() => novoLink(p)}
                          disabled={ocupado}
                          className="flex items-center gap-1.5 rounded-lg border border-indigo-300 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-50 disabled:opacity-50"
                        >
                          <Link2 className="h-4 w-4" /> Novo link
                        </button>
                      )}

                      {["AGUARDANDO_CLIENTE", "EXPIRADA", "PREENCHIDA"].includes(p.status) && (
                        <button
                          onClick={() => cancelar(p)}
                          disabled={ocupado}
                          className="flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-bold text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          <XCircle className="h-4 w-4" /> Cancelar
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {linkGerado && (
        <LinkGerado
          token={linkGerado.token}
          expiraEm={linkGerado.expiraEm}
          onClose={() => setLinkGerado(null)}
        />
      )}
    </div>
  );
}
