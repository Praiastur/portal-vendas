// app/(dashboard)/vendas/nova/steps/StepContrato.tsx  (ajuste o caminho se necessário)
// ✅ Arquivo COMPLETO pronto pra copiar e colar
import { useEffect, useState } from "react";
import { Card, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { StepProps } from "../types";
import { ModalDecisaoVenda } from "@/components/ModalDecisaoVenda";
import { PLANO_FAMILIA } from "../planoMensal";
import { QuemVendeu } from "../QuemVendeu";
import { useAuth } from "@/context/AuthContext";

export function StepContrato({ formData, handleChange, setFormData }: StepProps) {
  const [showModal, setShowModal] = useState(false);
  const { user } = useAuth();

  useEffect(() => {
    // se ainda não escolheu o modo, abre modal
    if (!formData.tipoEnvioContrato) {
      setShowModal(true);
    }
    // ✅ NÃO buscar "proximo numero" aqui.
    // O número oficial agora é gerado SOMENTE no backend ao finalizar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDecisaoModal = (gerarDigital: boolean) => {
    if (!setFormData) return;

    const tipoEnvio = gerarDigital ? "Digital" : "Manual";

    setFormData((prev) => ({
      ...prev,
      tipoEnvioContrato: tipoEnvio,

      // ✅ Digital: deixa vazio e bloqueia edição (backend gera ao finalizar)
      // ✅ Manual: permite digitar
      numeroContrato: gerarDigital ? "" : prev.numeroContrato || "",

      // ✅ Se for digital, força Online (igual você já fazia)
      tipoVenda: gerarDigital ? "Online" : prev.tipoVenda,
    }));

    setShowModal(false);
  };

  const isDigital = formData.tipoEnvioContrato === "Digital";
  const isMensal = formData.modeloPlano === "MENSAL";

  const escolherModeloPlano = (modelo: "PARCELADO" | "MENSAL") => {
    if (!setFormData) return;
    setFormData((prev) => ({
      ...prev,
      modeloPlano: modelo,
      // Plano Família usa número próprio gerado pelo sistema: descarta o digitado
      ...(modelo === "MENSAL" ? { numeroContrato: "" } : {}),
      // Plano mensal não aceita estrangeiro (mensalidade é boleto, exige CPF)
      ...(modelo === "MENSAL" ? { estrangeiro: false } : { vendidoPor: "", vendidoPorNome: "" }),
    }));
  };

  return (
    <>
      <ModalDecisaoVenda
        isOpen={showModal}
        loading={false} // ✅ não tem mais loading de número
        onClose={() => {}}
        onConfirm={handleDecisaoModal}
      />

      <Card>
        <CardHeader title="Dados Iniciais" subtitle="Identificação do documento" />

        <div className="px-6 pb-2 flex justify-end">
          <button
            onClick={() => setShowModal(true)}
            className="text-xs text-blue-600 hover:underline cursor-pointer"
            type="button"
          >
            Alterar modo ({isDigital ? "Gerar Automático" : "Digitar Manual"})
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input
            label="Número do Contrato"
            name="numeroContrato"
            // Plano Família: número próprio (PF + ano + sequência), sempre gerado pelo sistema
            value={isMensal ? "" : formData.numeroContrato || ""}
            onChange={handleChange}
            required={!isDigital && !isMensal} // ✅ Digital não precisa preencher no front
            readOnly={isDigital || isMensal}
            disabled={isDigital || isMensal}
            className={isDigital || isMensal ? "bg-gray-100 cursor-not-allowed" : "bg-white"}
            placeholder={
              isMensal
                ? `Gerado ao finalizar (ex.: ${PLANO_FAMILIA.exemploNumero})`
                : isDigital
                ? "Será gerado automaticamente na finalização"
                : "Digite o número"
            }
          />

          <div className="flex flex-col gap-1">
            <label className="text-sm font-medium text-gray-700">Modalidade da Venda</label>
            <select
              name="tipoVenda"
              value={formData.tipoVenda || ""}
              onChange={handleChange}
              disabled={isDigital}
              className={`w-full border p-2.5 rounded-lg text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 transition-all ${
                isDigital ? "bg-gray-100 cursor-not-allowed" : "bg-white"
              }`}
              required
            >
              <option value="" disabled>
                Selecione...
              </option>
              <option value="Online">Online</option>
              <option value="Presencial">Presencial</option>
            </select>
          </div>

          <Input
            label="Evento"
            name="evento"
            value={formData.evento || ""}
            onChange={handleChange}
            required
            placeholder="Digite o nome do evento"
            className="col-span-1 md:col-span-2"
          />
        </div>

        {/* Tipo de plano: parcelados (de sempre) ou Plano Família mensal */}
        <div className="px-6 pt-4">
          <label className="text-sm font-medium text-gray-700">Tipo de plano</label>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-1">
            <button
              type="button"
              onClick={() => escolherModeloPlano("PARCELADO")}
              className={`rounded-xl border p-3 text-left transition ${
                !isMensal ? "border-blue-600 bg-blue-50" : "border-gray-200 bg-white hover:bg-gray-50"
              }`}
            >
              <div className="text-sm font-bold text-gray-900">Planos parcelados</div>
              <div className="text-xs text-gray-600">Bronze, Prata, Ouro e Diamante</div>
            </button>
            <button
              type="button"
              onClick={() => escolherModeloPlano("MENSAL")}
              className={`rounded-xl border p-3 text-left transition ${
                isMensal ? "border-purple-700 bg-purple-50" : "border-gray-200 bg-white hover:bg-gray-50"
              }`}
            >
              <div className="text-sm font-bold text-gray-900">Plano Família (mensal)</div>
              <div className="text-xs text-gray-600">Adesão de R$ {PLANO_FAMILIA.opcoesAdesao.join(" / ")} + 12x R$ 49,90 no boleto</div>
            </button>
          </div>
        </div>

        {isMensal && user?.role === "ADMIN" && (
          <QuemVendeu
            valor={formData.vendidoPor || ""}
            onEscolher={(vendidoPor, vendidoPorNome) => setFormData((prev) => ({ ...prev, vendidoPor, vendidoPorNome }))}
          />
        )}

        {/* ✅ Informação clara pro usuário */}
        {isDigital && (
          <div className="px-6 pb-4 pt-2">
            <p className="text-xs text-gray-500">
              No modo <b>Digital</b>, o número do contrato é definido automaticamente pelo sistema no momento em que você
              clicar em <b>Finalizar Venda</b>.
            </p>
          </div>
        )}
      </Card>
    </>
  );
}
