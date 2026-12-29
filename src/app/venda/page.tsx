"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import api from "@/service/api";
import { ArrowLeft, ArrowRight, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { toast } from "sonner";

import { StepContrato } from "./steps/StepContrato";
import { StepTitular } from "./steps/StepTitular";
import { StepCoTitular } from "./steps/StepCoTitular";
import { StepDependentes } from "./steps/StepDependentes";
import { StepEndereco } from "./steps/StepEndereco";
import { StepPagamento } from "./steps/StepPagamento";
import { StepPagamentoMensal } from "./steps/StepPagamentoMensal";
import { StepRevisao } from "./steps/StepRevisao";
import { VendaFormData } from "./types";
import { Etapa, validarEtapa } from "./validacoes";
import { useAuth } from "@/context/AuthContext";

const STEPS_LABELS = [
  "Contrato",
  "Titular",
  "Co-Titular",
  "Dependentes",
  "Endereço",
  "Pagamento",
  "Revisão",
];

const ETAPA_POR_STEP: Record<number, Etapa> = {
  0: "contrato",
  1: "titular",
  2: "cotitular",
  3: "dependentes",
  4: "endereco",
  5: "pagamento",
};

function makeRequestId() {
  try {
    // @ts-ignore
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
      return crypto.randomUUID();
    }
  } catch {}
  return `req_${Date.now()}_${Math.random().toString(16).slice(2)}`;
}

export default function VendaPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [currentStep, setCurrentStep] = useState(0);
  const [loading, setLoading] = useState(false);

  const sendingRef = useRef(false);
  const requestIdRef = useRef<string>(makeRequestId());

  const [formData, setFormData] = useState<VendaFormData>({
    tipoVenda: "Presencial",
    modeloPlano: "PARCELADO",
    tipoContratoNome: "Ouro",
    tipoEntrada: "COM_ENTRADA",
    estrangeiro: false,
    paisEstrangeiro: "PY",
    numeroContrato: "",
    valorTotalPlano: "",
    nomeTitular: "",
    cpfTitular: "",
    rgTitular: "",
    telefoneTitular: "",
    emailTitular: "",
    dataNascimentoTitular: "",
    estadoCivilTitular: "",
    profissaoTitular: "",
    sexoTitular: "Masculino",
    nomeCoTitular: "",
    cpfCoTitular: "",
    rgCoTitular: "",
    telefoneCoTitular: "",
    emailCoTitular: "",
    dataNascimentoCoTitular: "",
    profissaoCoTitular: "",
    sexoCoTitular: "Feminino",

    // Dependentes
    nomeDependente1: "",
    cpfDependente1: "",
    parentescoDependente1: "",
    telefoneDependente1: "",
    dataNascimentoDependente1: "",
    nomeDependente2: "",
    cpfDependente2: "",
    parentescoDependente2: "",
    telefoneDependente2: "",
    dataNascimentoDependente2: "",
    nomeDependente3: "",
    cpfDependente3: "",
    parentescoDependente3: "",
    telefoneDependente3: "",
    dataNascimentoDependente3: "",
    nomeDependente4: "",
    cpfDependente4: "",
    parentescoDependente4: "",
    telefoneDependente4: "",
    dataNascimentoDependente4: "",

    // Endereço e Pagamento
    cep: "",
    rua: "",
    bairro: "",
    cidade: "",
    estado: "",
    formaDePagamentoNome: "Cartão de Crédito",
    valorEntrada: "",
    formaDePagamentoEntradaNome: "Pix",
    valorParcela: "",
    detalhesParcelamento: "",
    obsPagamento: "",

    // Evento
    evento: "",
  });

  // Proposta por link: /venda?proposta=<id> carrega o que o vendedor definiu e o
  // que o cliente preencheu. O resto do fluxo é o mesmo de uma venda online.
  const [idProposta, setIdProposta] = useState<number | null>(null);
  const [carregandoProposta, setCarregandoProposta] = useState(false);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("proposta");
    if (!id) return;

    setCarregandoProposta(true);
    api
      .get(`/api/propostas/${encodeURIComponent(id)}`)
      .then(({ data }) => {
        const proposta = data?.data;

        if (!proposta?.podeConverter) {
          toast.error(
            proposta?.bloqueio || "Essa proposta não está disponível para finalizar."
          );
          router.push("/propostas");
          return;
        }

        setFormData((prev) => ({
          ...prev,
          ...(proposta.dadosComerciais || {}),
          ...(proposta.dadosCliente || {}),
          paisEstrangeiro: proposta.dadosCliente?.paisEstrangeiro || prev.paisEstrangeiro,
          tipoVenda: "Online",
          tipoEnvioContrato: "Digital",
          numeroContrato: "",
        }));
        setIdProposta(proposta.id);
      })
      .catch((error) => {
        toast.error(
          error?.response?.data?.message || "Não foi possível carregar a proposta."
        );
        router.push("/propostas");
      })
      .finally(() => setCarregandoProposta(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const validarStepAtual = () => {
    let etapa = ETAPA_POR_STEP[currentStep];
    if (!etapa) return true;
    // Plano Família mensal tem a própria etapa de pagamento
    if (etapa === "pagamento" && formData.modeloPlano === "MENSAL") {
      etapa = "pagamento_mensal";
    }

    const erro = validarEtapa(etapa, formData);
    if (erro) {
      toast.error(erro);
      return false;
    }
    // Administrador vende em nome de alguém: a comissão vai para o supervisor dessa pessoa
    if (etapa === "contrato" && formData.modeloPlano === "MENSAL" && user?.role === "ADMIN" && !formData.vendidoPor) {
      toast.error('Escolha em "Quem vendeu?" o vendedor ou supervisor desta venda.');
      return false;
    }
    return true;
  };

  const handleNext = () => {
    const podeAvancar = validarStepAtual();
    if (!podeAvancar) return;

    setCurrentStep((prev) => Math.min(prev + 1, STEPS_LABELS.length - 1));
  };

  const handlePrev = () => setCurrentStep((prev) => Math.max(prev - 1, 0));

  const processarEnvio = async (gerarContrato: boolean) => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setLoading(true);

    try {
      // Sem checagem de token aqui: se a sessão tiver vencido, o AuthContext
      // abre a janelinha de login e reenvia esta mesma venda depois.
      const payload: any = {
        ...formData,
        numeroContrato: formData.numeroContrato || "",
        gerarContrato,
        requestId: requestIdRef.current,
        ...(idProposta ? { idProposta } : {}),
      };

      // Plano Família mensal: rota própria (a dos planos parcelados não muda)
      if (formData.modeloPlano === "MENSAL") {
        const { data } = await api.post("/api/vendas/mensal/criar-analise", payload, {
          headers: { "Idempotency-Key": requestIdRef.current },
        });
        const r = data?.data || {};

        if (gerarContrato && r.clickSignSucesso === false) {
          toast.warning("Venda salva, mas o contrato falhou!", {
            description: `Motivo: ${r.clickSignErro || "Erro na Clicksign"}`,
            duration: 6000,
          });
        } else {
          toast.success(`Plano Família salvo! Contrato ${r.numeroContrato || ""}`, {
            description: gerarContrato
              ? "O contrato foi enviado para o WhatsApp do cliente."
              : "Salvo com sucesso (Contrato manual).",
            duration: 4000,
          });
        }
        if (r.bitrixErro) {
          toast.warning(r.bitrixId ? "Confira o Bitrix" : "Bitrix não atualizado", { description: r.bitrixErro, duration: 6000 });
        }

        router.push("/dashboard");
        return;
      }

      const { data } = await api.post("/api/vendas/criar-analise", payload, {
        headers: {
          "Idempotency-Key": requestIdRef.current,
        },
      });

      if (gerarContrato) {
        if (data.clickSignSucesso === false) {
          toast.warning("Venda salva, mas o contrato falhou!", {
            description: `Motivo: ${data.clickSignErro || "Erro na Clicksign"}`,
            duration: 6000,
          });
        } else {
          toast.success("Venda salva!", {
            description: "O contrato foi enviado para o WhatsApp do cliente.",
            duration: 4000,
          });
        }
      } else {
        toast.success("Venda registrada!", {
          description: "Salvo com sucesso (Contrato manual).",
          duration: 4000,
        });
      }

      router.push(idProposta ? "/propostas" : "/dashboard");
    } catch (error: any) {
      console.error(error);
      const msg = error.response?.data?.message || "Erro ao processar venda.";

      toast.error("Erro ao finalizar", {
        description: msg,
      });

      requestIdRef.current = makeRequestId();
    } finally {
      setLoading(false);
      sendingRef.current = false;
    }
  };

  const renderStep = () => {
    const props = { formData, handleChange, setFormData };

    switch (currentStep) {
      case 0:
        return <StepContrato {...props} />;
      case 1:
        return <StepTitular {...props} />;
      case 2:
        return <StepCoTitular {...props} />;
      case 3:
        return <StepDependentes {...props} />;
      case 4:
        return <StepEndereco {...props} />;
      case 5:
        return formData.modeloPlano === "MENSAL" ? (
          <StepPagamentoMensal {...props} />
        ) : (
          <StepPagamento {...props} />
        );
      case 6:
        return <StepRevisao formData={formData} />;
      default:
        return null;
    }
  };

  const isLastStep = currentStep === STEPS_LABELS.length - 1;

  return (
    <div className="min-h-screen bg-gray-50 pb-20 relative">
      <div className="bg-white shadow-sm sticky top-0 z-10 px-4 py-4">
        <div className="max-w-4xl mx-auto flex justify-between items-center">
          <h1 className="text-xl font-bold text-gray-800">Nova Venda</h1>
          <div className="text-sm text-gray-500 font-medium">
            Passo {currentStep + 1} de {STEPS_LABELS.length}:{" "}
            <span className="text-blue-600">{STEPS_LABELS[currentStep]}</span>
          </div>
        </div>

        <div className="w-full bg-gray-200 h-1.5 mt-4">
          <div
            className="bg-blue-600 h-1.5 transition-all duration-300 ease-in-out"
            style={{
              width: `${((currentStep + 1) / STEPS_LABELS.length) * 100}%`,
            }}
          />
        </div>
      </div>

      <main className="max-w-4xl mx-auto px-4 py-8">
        {idProposta && (
          <div className="mb-4 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-sm text-indigo-900">
            <b>Proposta #{idProposta}</b>: dados preenchidos pelo cliente. Revise
            cada etapa e corrija o que for preciso antes de finalizar.
          </div>
        )}
        {carregandoProposta ? (
          <div className="text-center text-gray-500 py-16">Carregando proposta...</div>
        ) : (
          renderStep()
        )}
      </main>

      <div className="fixed bottom-0 left-0 right-0 bg-white border-t p-4 z-20 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.1)]">
        <div className="max-w-4xl mx-auto flex justify-between items-center">
          <div className="w-32">
            {currentStep > 0 && (
              <Button
                onClick={handlePrev}
                variant="outline"
                className="w-full border-gray-300 text-gray-700 hover:bg-gray-50"
                disabled={loading}
              >
                <ArrowLeft className="mr-2 h-4 w-4" /> Anterior
              </Button>
            )}
          </div>

          <div className="w-auto md:w-auto">
            {isLastStep ? (
              <Button
                onClick={() => {
                  // @ts-ignore
                  const deveGerar = formData.tipoEnvioContrato === "Digital";
                  processarEnvio(Boolean(deveGerar));
                }}
                disabled={loading}
                className="bg-green-600 hover:bg-green-700 w-full md:w-48"
              >
                {loading ? (
                  <span className="flex items-center gap-2">Processando...</span>
                ) : (
                  <span className="flex items-center gap-2">
                    Finalizar Venda <CheckCircle size={18} />
                  </span>
                )}
              </Button>
            ) : (
              <Button onClick={handleNext} className="w-32" disabled={loading}>
                Próximo <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
