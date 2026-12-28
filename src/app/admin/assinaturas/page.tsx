"use client";

// Admin do Plano Família mensal: acompanha o faturamento automático na Omie Reservado
// (cliente, adesão baixada, comissão do vendedor e 12 boletos de mensalidade) e
// resolve as exceções na mão.

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import api from "@/service/api";
import { useAuth } from "@/context/AuthContext";
import { toast } from "sonner";
import { ArrowLeft, Loader2, RefreshCw, Receipt, CheckCircle2, AlertTriangle, Circle } from "lucide-react";

type Mensalidade = {
  parcela: number;
  codigo: number;
  vencimento: string;
  boleto?: { numero?: string | null; codigoBarras?: string | null } | null;
};

type PessoaOmie = {
  chave: string;
  papel: string;
  nome: string;
  vinculado: boolean;
  erro?: string;
};

type Assinatura = {
  id: number;
  id_venda: number;
  numero_contrato: string;
  nome_titular?: string;
  cpf_titular?: string;
  vendedor_nome?: string;
  supervisor_nome?: string;
  id_supervisor?: number;
  id_vendedor?: number;
  cargo_vendedor?: string;
  id_vendedor_omie_reservado?: number | null;
  id_fornecedor_omie_reservado?: number | null;
  valor_adesao: string | number;
  forma_pagamento_adesao: string;
  valor_mensalidade: string | number;
  qtd_mensalidades: number;
  data_primeira_mensalidade: string;
  status: string;
  status_venda?: string;
  status_contrato?: string;
  erro_omie?: { etapa?: string; mensagem?: string; em?: string } | null;
  omie_cliente?: number | null;
  omie_cr_adesao?: number | null;
  omie_adesao_baixada?: boolean;
  omie_cp_comissao?: number | null;
  mensalidades_criadas?: number;
  omie_cr_mensalidades?: Mensalidade[];
  omie_clientes?: PessoaOmie[];
  pessoas_no_contrato?: number;
  data_venda?: string;
  faturada_em?: string | null;
  faturada_por_nome?: string | null;
  proxima_tentativa_em?: string | null;
  atencao?: string | null;
};

const ATENCAO = "ATENCAO"; // filtro da tela, não é status do banco

const CONTRATO: Record<string, string> = {
  AGUARDANDO: "Aguardando assinaturas",
  ASSINADO: "Contrato assinado",
  ASSINATURA_PARCIAL: "Assinatura incompleta",
  CANCELADO: "Contrato cancelado",
};

const STATUS: Record<string, { rotulo: string; cor: string }> = {
  AGUARDANDO_FATURAMENTO: { rotulo: "Aguardando faturamento", cor: "bg-amber-100 text-amber-800 border-amber-200" },
  FATURANDO: { rotulo: "Faturando...", cor: "bg-blue-100 text-blue-800 border-blue-200" },
  FATURADA: { rotulo: "Faturada", cor: "bg-green-100 text-green-800 border-green-200" },
  ERRO_OMIE: { rotulo: "Erro na Omie", cor: "bg-red-100 text-red-800 border-red-200" },
  CANCELADA: { rotulo: "Cancelada", cor: "bg-gray-100 text-gray-600 border-gray-200" },
};

// Mensagem que a API devolve em { message }
function mensagemErro(error: unknown): string | undefined {
  return (error as { response?: { data?: { message?: string } } })?.response?.data?.message;
}

function moeda(v: string | number) {
  return (Number(v) || 0).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function dataBR(v?: string | null) {
  if (!v) return "-";
  const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}/${m[2]}/${m[1]}`;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? String(v) : d.toLocaleDateString("pt-BR");
}

function horaBR(v: string) {
  return new Date(v).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function Passo({ ok, texto }: { ok: boolean; texto: string }) {
  return (
    <span className={`inline-flex items-center gap-1 text-xs ${ok ? "text-green-700" : "text-gray-400"}`}>
      {ok ? <CheckCircle2 size={14} /> : <Circle size={14} />} {texto}
    </span>
  );
}

function CodigoOmie({
  rotulo,
  valor,
  onSalvar,
}: {
  rotulo: string;
  valor?: number | null;
  onSalvar: (codigo: string) => Promise<void>;
}) {
  const [codigo, setCodigo] = useState(valor ? String(valor) : "");
  const [salvando, setSalvando] = useState(false);

  return (
    <div className="flex items-end gap-2">
      <label className="flex flex-col text-xs text-gray-600">
        {rotulo}
        <input
          value={codigo}
          onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ""))}
          placeholder="código na Omie Reservado"
          className="mt-1 w-48 rounded-lg border border-gray-300 px-2 py-1.5 text-sm text-gray-900"
        />
      </label>
      <button
        type="button"
        disabled={salvando || !codigo}
        onClick={async () => {
          setSalvando(true);
          try {
            await onSalvar(codigo);
          } finally {
            setSalvando(false);
          }
        }}
        className="rounded-lg bg-gray-800 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
      >
        {salvando ? "..." : "Salvar"}
      </button>
    </div>
  );
}

export default function AdminAssinaturasPage() {
  const { user } = useAuth();
  const [filtro, setFiltro] = useState("");
  const [lista, setLista] = useState<Assinatura[]>([]);
  const [automatico, setAutomatico] = useState<boolean | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [faturando, setFaturando] = useState<number | null>(null);
  const [aberta, setAberta] = useState<number | null>(null);
  const [buscandoBoleto, setBuscandoBoleto] = useState<string | null>(null);

  const carregar = useCallback(async () => {
    setCarregando(true);
    try {
      const { data } = await api.get("/api/admin/assinaturas", {
        params: filtro && filtro !== ATENCAO ? { status: filtro } : {},
      });
      const todas: Assinatura[] = data?.data || [];
      setLista(filtro === ATENCAO ? todas.filter((a) => a.atencao) : todas);
      setAutomatico(Boolean(data?.automatico));
    } catch (error: unknown) {
      toast.error(mensagemErro(error) || "Erro ao carregar assinaturas.");
    } finally {
      setCarregando(false);
    }
  }, [filtro]);

  useEffect(() => {
    if (user?.role === "ADMIN") carregar();
  }, [user?.role, carregar]);

  async function faturar(a: Assinatura) {
    const semAssinatura =
      a.status_contrato === "ASSINADO" ? "" : "ATENÇÃO: o portal não confirmou a assinatura de todos neste contrato.\n\n";
    const ok = window.confirm(
      semAssinatura +
      `Faturar o contrato ${a.numero_contrato} na Omie Reservado?\n\n` +
        `Serão criados: cliente, adesão de ${moeda(a.valor_adesao)} (já baixada), ` +
        `comissão de ${moeda(a.valor_adesao)} para o supervisor e ${a.qtd_mensalidades} boletos de ${moeda(
          a.valor_mensalidade
        )}.`
    );
    if (!ok) return;

    setFaturando(a.id);
    try {
      const { data } = await api.post(`/api/admin/assinaturas/${a.id}/faturar`);
      toast.success(data?.message || "Faturada.");
    } catch (error: unknown) {
      toast.error("Não foi possível faturar", {
        description: mensagemErro(error) || "Erro na Omie Reservado.",
        duration: 8000,
      });
    } finally {
      setFaturando(null);
      carregar();
    }
  }

  // O link da Omie vale 24 h: busca um novo a cada clique
  async function abrirBoleto(a: Assinatura, parcela: number) {
    // a aba precisa abrir no clique, senão o navegador bloqueia como pop-up
    const aba = window.open("", "_blank");
    setBuscandoBoleto(`${a.id}-${parcela}`);
    try {
      const { data } = await api.get(`/api/admin/assinaturas/${a.id}/boletos/${parcela}`);
      if (aba) {
        aba.opener = null;
        aba.location.href = data.data.link;
      } else {
        toast.error("O navegador bloqueou a nova aba. Libere os pop-ups deste site.");
      }
    } catch (error: unknown) {
      aba?.close();
      toast.error(mensagemErro(error) || "Não foi possível abrir o boleto.", { duration: 8000 });
    } finally {
      setBuscandoBoleto(null);
    }
  }

  async function salvarCodigo(tipo: "supervisor" | "vendedor", id: number | undefined, codigo: string) {
    if (!id) return;
    try {
      await api.put(`/api/admin/omie-reservado/${tipo}/${id}`, { codigo });
      toast.success("Código salvo.");
      carregar();
    } catch (error: unknown) {
      toast.error(mensagemErro(error) || "Erro ao salvar o código.");
    }
  }

  if (user && user.role !== "ADMIN") {
    return <div className="p-8 text-center text-gray-500">Acesso restrito ao administrador.</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <main className="mx-auto w-full max-w-6xl px-4 py-8">
        <Link href="/dashboard" className="mb-4 inline-flex items-center gap-2 text-sm text-gray-500 hover:text-gray-800">
          <ArrowLeft size={16} /> Voltar
        </Link>

        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-900">
              <Receipt className="text-purple-700" /> Plano Família - assinaturas
            </h1>
            <p className="text-sm text-gray-500">
              {automatico === false
                ? "O faturamento automático está desligado: fature aqui os contratos assinados."
                : "Quando todos assinam o contrato, o portal fatura sozinho na Omie da Reservado. Aqui você só resolve as exceções."}
            </p>
            {automatico !== null && (
              <span
                className={`mt-2 inline-block rounded-full border px-2 py-0.5 text-xs font-semibold ${
                  automatico
                    ? "border-green-200 bg-green-100 text-green-800"
                    : "border-gray-200 bg-gray-100 text-gray-600"
                }`}
              >
                Automático {automatico ? "ligado" : "desligado"}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={filtro}
              onChange={(e) => setFiltro(e.target.value)}
              className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            >
              <option value="">Todos os status</option>
              <option value={ATENCAO}>Precisa de atenção</option>
              {Object.entries(STATUS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.rotulo}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={carregar}
              className="rounded-lg border border-gray-300 bg-white p-2 text-gray-600 hover:bg-gray-50"
              title="Atualizar"
            >
              <RefreshCw size={18} className={carregando ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {carregando && lista.length === 0 && (
          <div className="flex justify-center py-16 text-gray-400">
            <Loader2 className="animate-spin" />
          </div>
        )}

        {!carregando && lista.length === 0 && (
          <div className="rounded-2xl border-2 border-dashed border-gray-200 p-10 text-center text-gray-400">
            Nenhuma assinatura encontrada.
          </div>
        )}

        <div className="space-y-4">
          {lista.map((a) => {
            const st = STATUS[a.status] || { rotulo: a.status, cor: "bg-gray-100 text-gray-700 border-gray-200" };
            // depois de um erro na Omie os códigos podem ser corrigidos (ex.: digitado errado)
            const corrigir = a.status === "ERRO_OMIE";
            // supervisor/vendedor sem código são cadastrados na Omie pelo próprio faturamento
            const podeFaturar =
              (a.status === "AGUARDANDO_FATURAMENTO" || a.status === "ERRO_OMIE") &&
              Boolean(a.id_supervisor) &&
              String(a.status_venda || "").toUpperCase() !== "EXCLUIDO";
            const mensalidades = a.omie_cr_mensalidades || [];
            const pessoas = a.omie_clientes || [];
            const vinculadas = pessoas.filter((p) => p.vinculado).length;
            const recusadas = pessoas.filter((p) => p.erro);

            return (
              <div key={a.id} className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-lg font-bold text-gray-900">{a.numero_contrato}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${st.cor}`}>{st.rotulo}</span>
                    </div>
                    <p className="text-sm text-gray-700">
                      {a.nome_titular || "-"} <span className="text-gray-400">· {a.cpf_titular || ""}</span>
                    </p>
                    <p className="text-xs text-gray-500">
                      Venda {dataBR(a.data_venda)} · Vendedor {a.vendedor_nome || "-"} · Supervisor {a.supervisor_nome || "-"}
                    </p>
                  </div>

                  <div className="text-right text-sm text-gray-700">
                    <div>
                      Adesão <b>{moeda(a.valor_adesao)}</b> ({a.forma_pagamento_adesao})
                    </div>
                    <div>
                      {a.qtd_mensalidades}x <b>{moeda(a.valor_mensalidade)}</b> · 1ª em {dataBR(a.data_primeira_mensalidade)}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-4">
                  <Passo
                    ok={a.status_contrato === "ASSINADO"}
                    texto={CONTRATO[a.status_contrato || ""] || "Contrato não enviado"}
                  />
                  <Passo ok={Boolean(a.omie_cliente)} texto="Cliente" />
                  <Passo ok={Boolean(a.omie_cr_adesao)} texto="Adesão" />
                  <Passo ok={Boolean(a.omie_adesao_baixada)} texto="Adesão baixada" />
                  <Passo ok={Boolean(a.omie_cp_comissao)} texto="Comissão" />
                  <Passo
                    ok={(a.mensalidades_criadas || 0) >= a.qtd_mensalidades}
                    texto={`Mensalidades ${a.mensalidades_criadas || 0}/${a.qtd_mensalidades}`}
                  />
                  {/* vendas faturadas antes deste passo existir não têm a lista */}
                  {(a.status !== "FATURADA" || pessoas.length > 0) && (
                    <Passo
                      ok={vinculadas >= (a.pessoas_no_contrato || 1)}
                      texto={`Família no contrato ${vinculadas}/${a.pessoas_no_contrato || 1}`}
                    />
                  )}
                </div>

                {a.atencao && (
                  <div className="mt-3 flex gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-medium text-amber-900">
                    <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                    <div>{a.atencao}</div>
                  </div>
                )}

                {recusadas.length > 0 && (
                  <div className="mt-3 flex gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                    <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                    <div>
                      A Omie recusou o cadastro abaixo. A cobrança não muda; cadastre na Omie Reservado
                      com a característica &quot;Nº do contrato&quot; = <b>{a.numero_contrato}</b>.
                      {recusadas.map((p) => (
                        <div key={p.chave} className="mt-1 text-xs">
                          <b>{p.nome}</b> ({p.papel.toLowerCase()}): {p.erro}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {a.status !== "FATURADA" && a.erro_omie && (
                  <div className="mt-3 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                    <AlertTriangle size={18} className="mt-0.5 shrink-0" />
                    <div>
                      Parou em <b>{a.erro_omie.etapa}</b>: {a.erro_omie.mensagem}
                      {automatico && !a.atencao && a.status_contrato === "ASSINADO" && a.proxima_tentativa_em && (
                        <div className="mt-1 text-xs">
                          O portal tenta de novo sozinho a partir de {horaBR(a.proxima_tentativa_em)}.
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {corrigir && (
                  <div className="mt-3 space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
                    <p className="text-xs font-semibold text-amber-900">
                      Se o erro for de código, corrija os códigos da Omie
                      Reservado (valem para as próximas vendas também):
                    </p>
                    <div className="flex flex-wrap gap-4">
                      <CodigoOmie
                        valor={a.id_fornecedor_omie_reservado}
                        rotulo={`Supervisor ${a.supervisor_nome || ""} (fornecedor)`}
                        onSalvar={(c) => salvarCodigo("supervisor", a.id_supervisor, c)}
                      />
                      {a.cargo_vendedor === "VENDEDOR" && (
                        <CodigoOmie
                          valor={a.id_vendedor_omie_reservado}
                          rotulo={`Vendedor ${a.vendedor_nome || ""}`}
                          onSalvar={(c) => salvarCodigo("vendedor", a.id_vendedor, c)}
                        />
                      )}
                    </div>
                  </div>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  {a.status !== "FATURADA" && (
                    <button
                      type="button"
                      disabled={!podeFaturar || faturando !== null}
                      onClick={() => faturar(a)}
                      className="inline-flex items-center gap-2 rounded-lg bg-purple-700 px-4 py-2 text-sm font-bold text-white hover:bg-purple-800 disabled:opacity-40"
                    >
                      {faturando === a.id && <Loader2 size={16} className="animate-spin" />}
                      {a.status === "ERRO_OMIE" ? "Continuar faturamento" : "Faturar na Omie Reservado"}
                    </button>
                  )}

                  {mensalidades.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setAberta(aberta === a.id ? null : a.id)}
                      className="text-sm text-purple-700 hover:underline"
                    >
                      {aberta === a.id ? "Esconder boletos" : "Ver boletos"}
                    </button>
                  )}

                  {a.faturada_em && (
                    <span className="text-xs text-gray-500">
                      Faturada em {dataBR(a.faturada_em)}
                      {a.faturada_por_nome ? ` · ${a.faturada_por_nome}` : ""}
                    </span>
                  )}
                </div>

                {aberta === a.id && (
                  <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
                    {mensalidades.map((m) => (
                      <div key={m.parcela} className="rounded-lg border border-gray-200 bg-gray-50 p-2 text-xs text-gray-700">
                        <div className="font-semibold">
                          {m.parcela}ª · {dataBR(m.vencimento)}
                        </div>
                        <button
                          type="button"
                          disabled={buscandoBoleto !== null}
                          onClick={() => abrirBoleto(a, m.parcela)}
                          className="text-purple-700 hover:underline disabled:opacity-40"
                        >
                          {buscandoBoleto === `${a.id}-${m.parcela}`
                            ? "Buscando..."
                            : m.boleto
                              ? "Abrir boleto"
                              : "Buscar na Omie"}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
