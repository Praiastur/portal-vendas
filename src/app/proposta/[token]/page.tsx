"use client";

// Página PÚBLICA do link da proposta: o cliente confere as condições definidas
// pelo vendedor e preenche só os dados cadastrais. Não dá acesso ao portal.

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import { toast } from "sonner";
import { ArrowLeft, ArrowRight, CheckCircle, Clock, XCircle, Send } from "lucide-react";

import apiPublica from "@/service/apiPublica";
import { Button } from "@/components/ui/Button";
import { StepTitular } from "@/app/venda/steps/StepTitular";
import { StepCoTitular } from "@/app/venda/steps/StepCoTitular";
import { StepDependentes } from "@/app/venda/steps/StepDependentes";
import { StepEndereco } from "@/app/venda/steps/StepEndereco";
import { VendaFormData } from "@/app/venda/types";
import { Etapa, validarEtapa } from "@/app/venda/validacoes";

type ResumoProposta = {
  plano: string;
  valorTotalPlano: string;
  tipoEntrada: "COM_ENTRADA" | "SEM_ENTRADA" | "ISENTA";
  valorEntrada: string;
  formaDePagamentoEntradaNome: string;
  comoPagaEntrada: string;
  formaDePagamentoNome: string;
  detalhesParcelamento: string;
};

type EstadoLink =
  | { codigo: "CARREGANDO" }
  | { codigo: "ERRO" }
  | { codigo: "INVALIDO" | "EXPIRADA" | "CANCELADA" | "ENVIADA" }
  | {
      codigo: "ABERTA";
      versao: number;
      expiraEm: string;
      vendedor: string;
      proposta: ResumoProposta;
    };

// Campos que o cliente pode preencher (o backend também filtra)
const CAMPOS_CLIENTE = [
  "estrangeiro",
  "paisEstrangeiro",
  "nomeTitular",
  "cpfTitular",
  "rgTitular",
  "sexoTitular",
  "dataNascimentoTitular",
  "telefoneTitular",
  "estadoCivilTitular",
  "profissaoTitular",
  "emailTitular",
  "nomeCoTitular",
  "cpfCoTitular",
  "rgCoTitular",
  "sexoCoTitular",
  "dataNascimentoCoTitular",
  "telefoneCoTitular",
  "emailCoTitular",
  "profissaoCoTitular",
  ...[1, 2, 3, 4].flatMap((i) => [
    `nomeDependente${i}`,
    `cpfDependente${i}`,
    `parentescoDependente${i}`,
    `telefoneDependente${i}`,
    `dataNascimentoDependente${i}`,
  ]),
  "cep",
  "rua",
  "bairro",
  "cidade",
  "estado",
];

const ETAPAS: { label: string; etapa: Etapa | null }[] = [
  { label: "Seus dados", etapa: "titular" },
  { label: "Co-titular", etapa: "cotitular" },
  { label: "Dependentes", etapa: "dependentes" },
  { label: "Endereço", etapa: "endereco" },
  { label: "Confirmar", etapa: null },
];

function formInicial(): VendaFormData {
  const base: Record<string, any> = {};
  CAMPOS_CLIENTE.forEach((c) => (base[c] = ""));

  return {
    ...base,
    estrangeiro: false,
    paisEstrangeiro: "PY",
    sexoTitular: "",
    sexoCoTitular: "",
    // usados só pelos textos dos componentes
    tipoVenda: "Online",
    tipoEnvioContrato: "Digital",
  } as VendaFormData;
}

function formatarMoeda(valor: unknown) {
  const n = Number(valor || 0);
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    Number.isFinite(n) ? n : 0
  );
}

function formatarData(iso: string) {
  try {
    return new Date(iso).toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function Logo() {
  return (
    <div className="flex justify-center mb-4">
      <div className="relative h-16 w-16">
        <Image src="/Logo-P.png" alt="Praiastur" fill className="object-contain" />
      </div>
    </div>
  );
}

function TelaAviso({
  icone,
  titulo,
  texto,
}: {
  icone: React.ReactNode;
  titulo: string;
  texto: string;
}) {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
        <Logo />
        <div className="flex justify-center mb-3">{icone}</div>
        <h1 className="text-xl font-bold text-gray-900">{titulo}</h1>
        <p className="text-sm text-gray-600 mt-2">{texto}</p>
      </div>
    </div>
  );
}

function Linha({ label, valor }: { label: string; valor?: string }) {
  if (!valor) return null;
  return (
    <div className="flex justify-between gap-3 py-2 border-b border-gray-100 last:border-0 text-sm">
      <span className="text-gray-600">{label}</span>
      <span className="font-semibold text-gray-900 text-right">{valor}</span>
    </div>
  );
}

function ResumoCard({ proposta, vendedor }: { proposta: ResumoProposta; vendedor: string }) {
  const entrada =
    proposta.tipoEntrada === "SEM_ENTRADA"
      ? "Sem entrada"
      : proposta.tipoEntrada === "ISENTA"
      ? "Entrada bonificada"
      : formatarMoeda(proposta.valorEntrada);

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
      <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-gray-500">
        Sua proposta
      </div>
      <h2 className="text-lg font-bold text-gray-900 mt-1">Plano {proposta.plano}</h2>
      {vendedor && (
        <p className="text-xs text-gray-500 mt-0.5">Consultor(a): {vendedor}</p>
      )}

      <div className="mt-3">
        <Linha label="Valor total" valor={formatarMoeda(proposta.valorTotalPlano)} />
        <Linha label="Entrada" valor={entrada} />
        {proposta.tipoEntrada === "COM_ENTRADA" && (
          <>
            <Linha label="Pagamento da entrada" valor={proposta.formaDePagamentoEntradaNome} />
            <Linha label="Como a entrada será paga" valor={proposta.comoPagaEntrada} />
          </>
        )}
        <Linha label="Pagamento do plano" valor={proposta.formaDePagamentoNome} />
        <Linha label="Parcelas" valor={proposta.detalhesParcelamento} />
      </div>

      <p className="text-xs text-gray-500 mt-3">
        Essas condições foram definidas com o seu consultor. Se algo estiver
        diferente do combinado, fale com ele antes de enviar.
      </p>
    </div>
  );
}

export default function PropostaPublicaPage() {
  const params = useParams<{ token: string }>();
  const token = String(params?.token || "");

  const [estado, setEstado] = useState<EstadoLink>({ codigo: "CARREGANDO" });
  const [formData, setFormData] = useState<VendaFormData>(formInicial);
  const [passo, setPasso] = useState(0);
  const [aceite, setAceite] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [avisoVersao, setAvisoVersao] = useState(false);

  useEffect(() => {
    let ativo = true;

    apiPublica
      .get(`/api/publico/propostas/${encodeURIComponent(token)}`)
      .then(({ data }) => ativo && setEstado(data.data))
      .catch((error) => {
        if (!ativo) return;
        if (error?.response?.status === 404) setEstado({ codigo: "INVALIDO" });
        else setEstado({ codigo: "ERRO" });
      });

    return () => {
      ativo = false;
    };
  }, [token]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const irPara = (novo: number) => {
    setPasso(novo);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const avancar = () => {
    const etapa = ETAPAS[passo].etapa;
    if (etapa) {
      const erro = validarEtapa(etapa, formData, { estrito: true });
      if (erro) {
        toast.error(erro);
        return;
      }
    }
    irPara(Math.min(passo + 1, ETAPAS.length - 1));
  };

  const enviar = async () => {
    if (estado.codigo !== "ABERTA" || enviando) return;

    // revalida tudo antes de enviar
    for (let i = 0; i < ETAPAS.length; i++) {
      const etapa = ETAPAS[i].etapa;
      if (!etapa) continue;
      const erro = validarEtapa(etapa, formData, { estrito: true });
      if (erro) {
        toast.error(erro);
        irPara(i);
        return;
      }
    }

    if (!aceite) {
      toast.error("Marque a caixa autorizando o uso dos seus dados para continuar.");
      return;
    }

    const dados: Record<string, any> = {};
    CAMPOS_CLIENTE.forEach((c) => (dados[c] = formData[c]));
    if (!formData.estrangeiro) dados.paisEstrangeiro = "";

    setEnviando(true);
    try {
      await apiPublica.post(`/api/publico/propostas/${encodeURIComponent(token)}`, {
        versao: estado.versao,
        aceite: true,
        dados,
      });
      setEstado({ codigo: "ENVIADA" });
      window.scrollTo({ top: 0 });
    } catch (error: any) {
      const status = error?.response?.status;
      const resposta = error?.response?.data || {};

      if (status === 409 && resposta.codigo === "VERSAO") {
        // vendedor mudou as condições: mostra as novas e pede pra conferir
        setEstado({ ...resposta, codigo: "ABERTA" });
        setAvisoVersao(true);
        setAceite(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
        toast.warning("As condições da proposta foram atualizadas. Confira antes de enviar.");
      } else if (status === 410 && resposta.codigo) {
        setEstado({ codigo: resposta.codigo });
      } else if (status === 404) {
        setEstado({ codigo: "INVALIDO" });
      } else {
        toast.error(resposta.message || "Não foi possível enviar. Tente novamente.");
      }
    } finally {
      setEnviando(false);
    }
  };

  /* ---------------------------- estados do link ---------------------------- */
  if (estado.codigo === "CARREGANDO") {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center text-gray-500">
        Carregando sua proposta...
      </div>
    );
  }

  if (estado.codigo === "ERRO") {
    return (
      <TelaAviso
        icone={<XCircle className="h-12 w-12 text-gray-400" />}
        titulo="Não foi possível abrir a proposta"
        texto="Verifique sua conexão e tente abrir o link novamente."
      />
    );
  }

  if (estado.codigo === "INVALIDO") {
    return (
      <TelaAviso
        icone={<XCircle className="h-12 w-12 text-red-500" />}
        titulo="Link inválido"
        texto="Este link não é válido. Peça um novo link ao seu consultor."
      />
    );
  }

  if (estado.codigo === "EXPIRADA") {
    return (
      <TelaAviso
        icone={<Clock className="h-12 w-12 text-amber-500" />}
        titulo="Link expirado"
        texto="O prazo deste link terminou. Peça um novo link ao seu consultor."
      />
    );
  }

  if (estado.codigo === "CANCELADA") {
    return (
      <TelaAviso
        icone={<XCircle className="h-12 w-12 text-gray-400" />}
        titulo="Proposta encerrada"
        texto="Esta proposta não está mais disponível. Fale com seu consultor."
      />
    );
  }

  if (estado.codigo === "ENVIADA") {
    return (
      <TelaAviso
        icone={<CheckCircle className="h-12 w-12 text-green-600" />}
        titulo="Dados recebidos!"
        texto="Obrigado. Seu consultor vai conferir as informações e enviar o contrato para assinatura."
      />
    );
  }

  /* ------------------------------ formulário ------------------------------ */
  if (estado.codigo !== "ABERTA") return null;

  const props ={ formData, handleChange, setFormData, modoPublico: true };
  const ultimoPasso = passo === ETAPAS.length - 1;

  return (
    <div className="min-h-screen bg-gray-50 pb-28">
      <div className="bg-white shadow-sm sticky top-0 z-10 px-4 py-3">
        <div className="max-w-2xl mx-auto">
          <div className="flex justify-between items-center">
            <h1 className="text-base font-bold text-gray-800">Cadastro da proposta</h1>
            <span className="text-xs text-gray-500">
              {passo + 1} de {ETAPAS.length}:{" "}
              <span className="text-blue-600 font-medium">{ETAPAS[passo].label}</span>
            </span>
          </div>
          <div className="w-full bg-gray-200 h-1.5 mt-3 rounded">
            <div
              className="bg-blue-600 h-1.5 rounded transition-all duration-300"
              style={{ width: `${((passo + 1) / ETAPAS.length) * 100}%` }}
            />
          </div>
        </div>
      </div>

      <main className="max-w-2xl mx-auto px-4 py-6 space-y-4">
        {passo === 0 && (
          <>
            <Logo />
            <p className="text-sm text-gray-700 text-center">
              Confira sua proposta e preencha seus dados para gerarmos o contrato.
              <br />
              <span className="text-xs text-gray-500">
                Link válido até {formatarData(estado.expiraEm)}.
              </span>
            </p>
            <ResumoCard proposta={estado.proposta} vendedor={estado.vendedor} />
          </>
        )}

        {passo === 0 && <StepTitular {...props} />}
        {passo === 1 && <StepCoTitular {...props} />}
        {passo === 2 && (
          <>
            <p className="text-sm text-gray-600">
              Dependentes são opcionais. Adicione apenas se houver.
            </p>
            <StepDependentes {...props} />
          </>
        )}
        {passo === 3 && <StepEndereco {...props} />}

        {ultimoPasso && (
          <>
            {avisoVersao && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                Seu consultor atualizou as condições da proposta. Confira os
                valores abaixo antes de enviar.
              </div>
            )}

            <ResumoCard proposta={estado.proposta} vendedor={estado.vendedor} />

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 text-sm text-gray-800 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-[0.12em] text-gray-500 mb-2">
                Seus dados
              </div>
              <div><b>Titular:</b> {formData.nomeTitular}</div>
              <div>
                <b>{formData.estrangeiro ? "Documento" : "CPF"}:</b> {formData.cpfTitular}
              </div>
              <div><b>E-mail:</b> {formData.emailTitular}</div>
              <div><b>Telefone:</b> {formData.telefoneTitular}</div>
              {formData.nomeCoTitular && (
                <div><b>Co-titular:</b> {formData.nomeCoTitular}</div>
              )}
              {[1, 2, 3, 4]
                .filter((i) => formData[`nomeDependente${i}`])
                .map((i) => (
                  <div key={i}>
                    <b>Dependente {i}:</b> {formData[`nomeDependente${i}`]}
                  </div>
                ))}
              <div>
                <b>Endereço:</b> {formData.rua} — {formData.cidade}
                {formData.estado ? `/${formData.estado}` : ""}
              </div>
            </div>

            <label className="flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-4 cursor-pointer">
              <input
                type="checkbox"
                checked={aceite}
                onChange={(e) => setAceite(e.target.checked)}
                className="mt-1 h-5 w-5"
              />
              <span className="text-sm text-gray-800">
                Confirmo que as informações estão corretas e autorizo o uso dos
                meus dados para o cadastro e a emissão do contrato.
              </span>
            </label>
          </>
        )}
      </main>

      <div className="fixed bottom-0 left-0 right-0 bg-white border-t p-4 z-20">
        <div className="max-w-2xl mx-auto flex justify-between items-center gap-3">
          <div className="w-32">
            {passo > 0 && (
              <Button
                onClick={() => irPara(passo - 1)}
                variant="outline"
                className="w-full border-gray-300 text-gray-700"
                disabled={enviando}
              >
                <span className="flex items-center gap-2">
                  <ArrowLeft className="h-4 w-4" /> Voltar
                </span>
              </Button>
            )}
          </div>

          {ultimoPasso ? (
            <Button
              onClick={enviar}
              disabled={enviando || !aceite}
              className="bg-green-600 hover:bg-green-700 flex-1 max-w-xs"
            >
              {enviando ? (
                "Enviando..."
              ) : (
                <span className="flex items-center gap-2">
                  Enviar dados <Send size={16} />
                </span>
              )}
            </Button>
          ) : (
            <Button onClick={avancar} className="w-36">
              <span className="flex items-center gap-2">
                Próximo <ArrowRight className="h-4 w-4" />
              </span>
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
