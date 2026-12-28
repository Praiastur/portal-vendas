import React, { useEffect } from "react";
import { Card, CardHeader } from "@/components/ui/Card";
import { StepProps } from "../types";
import {
  PLANO_FAMILIA,
  FORMAS_PAGAMENTO_ADESAO,
  FORMAS_COBRANCA_MENSAL,
  formatarMoeda,
  totalPrimeiroAno,
  primeiraMensalidade,
  vencimentosMensalidades,
} from "../planoMensal";

function SectionHeader({ step, title, subtitle }: { step: string; title: string; subtitle?: string }) {
  return (
    <div className="mb-3">
      <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-gray-500">{step}</div>
      <h3 className="text-[15px] font-bold text-gray-900 mt-1">{title}</h3>
      {subtitle ? <p className="text-xs text-gray-500 mt-1 leading-relaxed">{subtitle}</p> : null}
    </div>
  );
}

export function StepPagamentoMensal({ formData, handleChange, setFormData }: StepProps) {
  const valorAdesao = Number(formData.valorAdesao) || 0;
  const valorAno = PLANO_FAMILIA.valorMensalidade * PLANO_FAMILIA.qtdMensalidades;
  const diaEscolhido = Number(formData.diaVencimento) || 0;
  const vencimentos = vencimentosMensalidades(primeiraMensalidade(diaEscolhido));

  // Valores padrão (o número do contrato PF é gerado pelo sistema ao finalizar).
  // Com uma única opção de adesão (hoje só R$ 299), ela já vem marcada.
  useEffect(() => {
    setFormData((prev) => {
      const adesaoValida = PLANO_FAMILIA.opcoesAdesao.includes(Number(prev.valorAdesao));
      return {
        ...prev,
        planoMensal: prev.planoMensal || PLANO_FAMILIA.chave,
        formaCobrancaMensal: prev.formaCobrancaMensal || "Boleto",
        valorAdesao:
          adesaoValida
            ? prev.valorAdesao
            : PLANO_FAMILIA.opcoesAdesao.length === 1
            ? String(PLANO_FAMILIA.opcoesAdesao[0])
            : "",
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const escolherAdesao = (valor: number) => {
    setFormData((prev) => ({ ...prev, valorAdesao: String(valor) }));
  };

  return (
    <Card>
      <CardHeader
        title="Pagamento - Plano Família (mensal)"
        subtitle="Adesão paga na hora + 12 mensalidades em boleto no nome do titular."
      />

      <div className="space-y-4">
        <section className="rounded-2xl border border-gray-200 bg-white p-4">
          <SectionHeader
            step="Etapa 1"
            title="Valor da adesão"
            subtitle="A adesão é a sua comissão. Ela é paga pelo cliente agora, cai na Reservado e depois é repassada para você."
          />

          <div className={`grid gap-3 ${PLANO_FAMILIA.opcoesAdesao.length > 1 ? "grid-cols-3" : "grid-cols-1 max-w-xs"}`}>
            {PLANO_FAMILIA.opcoesAdesao.map((valor) => {
              const ativo = valorAdesao === valor;
              return (
                <button
                  key={valor}
                  type="button"
                  onClick={() => escolherAdesao(valor)}
                  className={`rounded-2xl border p-4 text-center transition active:scale-[0.99] ${
                    ativo
                      ? "border-purple-700 bg-purple-700 text-white shadow-sm"
                      : "border-purple-200 bg-purple-50 text-purple-900 hover:bg-purple-100"
                  }`}
                >
                  <div className="text-lg font-bold">{formatarMoeda(valor)}</div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-4">
          <SectionHeader step="Etapa 2" title="Como o cliente pagou a adesão?" />
          <select
            name="formaPagamentoAdesao"
            value={formData.formaPagamentoAdesao || ""}
            onChange={handleChange}
            className="w-full border p-3.5 rounded-xl bg-white outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 shadow-sm text-sm"
          >
            <option value="">Selecione...</option>
            {FORMAS_PAGAMENTO_ADESAO.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-4">
          <SectionHeader
            step="Etapa 3"
            title="Mensalidades"
            subtitle={`${PLANO_FAMILIA.qtdMensalidades}x de ${formatarMoeda(
              PLANO_FAMILIA.valorMensalidade
            )} - valor fixo do plano, cobre titular, cotitular e filhos menores de 18.`}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1">
              <label className="text-sm font-bold text-gray-900">Forma de cobrança</label>
              <select
                name="formaCobrancaMensal"
                value={formData.formaCobrancaMensal || "Boleto"}
                onChange={handleChange}
                className="border p-3 rounded-xl bg-white outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 shadow-sm text-sm"
              >
                {FORMAS_COBRANCA_MENSAL.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-sm font-bold text-gray-900">Dia do vencimento</label>
              <div className="grid grid-cols-3 gap-2">
                {PLANO_FAMILIA.diasVencimento.map((dia) => {
                  const ativo = diaEscolhido === dia;
                  return (
                    <button
                      key={dia}
                      type="button"
                      onClick={() => setFormData((prev) => ({ ...prev, diaVencimento: String(dia) }))}
                      className={`rounded-xl border p-3 text-sm font-bold transition ${
                        ativo
                          ? "border-purple-700 bg-purple-700 text-white"
                          : "border-purple-200 bg-purple-50 text-purple-900 hover:bg-purple-100"
                      }`}
                    >
                      Dia {dia}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <p className="text-xs text-gray-500 mt-2">
            A 1ª mensalidade vence no dia escolhido do mês que vem; as outras, no mesmo dia dos meses seguintes.
          </p>

          {vencimentos.length > 0 && (
            <div className="mt-3 grid grid-cols-3 md:grid-cols-6 gap-2">
              {vencimentos.map((v, i) => {
                const [a, m, d] = v.split("-");
                return (
                  <div key={v} className="rounded-lg bg-gray-50 border border-gray-200 px-2 py-1.5 text-center">
                    <div className="text-[10px] text-gray-500">{i + 1}ª</div>
                    <div className="text-xs font-semibold text-gray-800">{`${d}/${m}/${a}`}</div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-purple-200 bg-purple-50 p-4">
          <SectionHeader step="Resumo" title="Total do primeiro ano" />
          <div className="space-y-1 text-sm text-gray-800">
            <div className="flex justify-between">
              <span>Adesão (paga agora)</span>
              <b>{valorAdesao ? formatarMoeda(valorAdesao) : "-"}</b>
            </div>
            <div className="flex justify-between">
              <span>
                {PLANO_FAMILIA.qtdMensalidades} mensalidades de {formatarMoeda(PLANO_FAMILIA.valorMensalidade)}
              </span>
              <b>{formatarMoeda(valorAno)}</b>
            </div>
            <div className="flex justify-between border-t border-purple-200 pt-2 mt-2 text-base">
              <span className="font-bold">Total 1º ano</span>
              <b className="text-purple-900">{valorAdesao ? formatarMoeda(totalPrimeiroAno(valorAdesao)) : "-"}</b>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-4">
          <SectionHeader step="Opcional" title="Observações" />
          <textarea
            name="obsPagamento"
            value={formData.obsPagamento}
            onChange={handleChange}
            rows={3}
            placeholder="Informações adicionais"
            className="border p-3 rounded-xl bg-white outline-none focus:ring-2 focus:ring-black w-full text-gray-900 text-sm"
          />
        </section>
      </div>
    </Card>
  );
}
