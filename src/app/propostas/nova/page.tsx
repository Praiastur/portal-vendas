"use client";

// Criar / editar proposta por link. Edição: /propostas/nova?id=<id>
// O vendedor define só a parte comercial; os dados do cliente vêm pelo link.

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Link2 } from "lucide-react";

import api from "@/service/api";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { StepPagamento } from "@/app/venda/steps/StepPagamento";
import { VendaFormData } from "@/app/venda/types";
import { validarEtapa } from "@/app/venda/validacoes";
import { LinkGerado } from "../LinkGerado";

const CAMPOS_COMERCIAIS = [
  "tipoContratoNome",
  "tipoEntrada",
  "valorTotalPlano",
  "valorEntrada",
  "ajustarParcelasPlano",
  "formaDePagamentoEntradaNome",
  "valorParcela",
  "formaDePagamentoNome",
  "detalhesParcelamento",
  "obsPagamento",
  "evento",
];

export default function NovaPropostaPage() {
  const router = useRouter();
  const [idEdicao, setIdEdicao] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [linkGerado, setLinkGerado] = useState<{ token: string; expiraEm: string } | null>(null);

  const [formData, setFormData] = useState<VendaFormData>({
    // Proposta por link é sempre venda online com contrato digital
    tipoVenda: "Online",
    tipoEnvioContrato: "Digital",
    numeroContrato: "",
    estrangeiro: false,
    identificacao: "",
    evento: "",
    tipoContratoNome: "Ouro",
    tipoEntrada: "COM_ENTRADA",
    valorTotalPlano: "",
    valorEntrada: "",
    formaDePagamentoEntradaNome: "Pix",
    valorParcela: "",
    formaDePagamentoNome: "Cartão de Crédito",
    detalhesParcelamento: "",
    obsPagamento: "",
  } as unknown as VendaFormData);

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id");
    if (!id) return;

    setIdEdicao(id);
    setCarregando(true);
    api
      .get(`/api/propostas/${encodeURIComponent(id)}`)
      .then(({ data }) => {
        const p = data?.data;
        if (!p?.podeEditar) {
          toast.error("Essa proposta não pode mais ser editada.");
          router.push("/propostas");
          return;
        }
        setFormData((prev) => ({
          ...prev,
          ...(p.dadosComerciais || {}),
          identificacao: p.identificacao || "",
        }));
      })
      .catch((error) => {
        toast.error(error?.response?.data?.message || "Proposta não encontrada.");
        router.push("/propostas");
      })
      .finally(() => setCarregando(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const salvar = async () => {
    const erro = validarEtapa("pagamento", formData);
    if (erro) {
      toast.error(erro);
      return;
    }

    const payload: Record<string, any> = { identificacao: formData.identificacao || "" };
    CAMPOS_COMERCIAIS.forEach((c) => (payload[c] = formData[c]));

    setSalvando(true);
    try {
      if (idEdicao) {
        await api.put(`/api/propostas/${encodeURIComponent(idEdicao)}`, payload);
        toast.success("Proposta atualizada!", {
          description: "O cliente verá as novas condições ao abrir o link.",
        });
        router.push("/propostas");
      } else {
        const { data } = await api.post("/api/propostas", payload);
        setLinkGerado({ token: data.data.token, expiraEm: data.data.expiraEm });
      }
    } catch (error: any) {
      toast.error(error?.response?.data?.message || "Não foi possível salvar a proposta.");
    } finally {
      setSalvando(false);
    }
  };

  const props = { formData, handleChange, setFormData };

  return (
    <div className="min-h-screen bg-gray-50 pb-28">
      <main className="max-w-4xl mx-auto px-4 py-6 space-y-4">
        <div className="flex items-center gap-3">
          <Link href="/propostas" className="text-gray-500 hover:text-gray-800">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-xl font-bold text-gray-800">
            {idEdicao ? `Editar proposta #${idEdicao}` : "Nova proposta por link"}
          </h1>
        </div>

        <p className="text-sm text-gray-600">
          Defina o plano e as condições combinadas. O cliente recebe um link,
          confere a proposta e preenche os dados dele. Depois você revisa e
          finaliza a venda normalmente (contrato digital pela ClickSign).
        </p>

        {carregando ? (
          <div className="text-center text-gray-500 py-16">Carregando...</div>
        ) : (
          <>
            <Card>
              <CardHeader title="Cliente" subtitle="Só para você identificar a proposta na lista." />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Identificação (opcional)"
                  name="identificacao"
                  value={formData.identificacao || ""}
                  onChange={handleChange}
                  maxLength={100}
                  placeholder="Ex.: João - WhatsApp"
                />
                <Input
                  label="Evento (opcional)"
                  name="evento"
                  value={formData.evento || ""}
                  onChange={handleChange}
                  maxLength={100}
                  placeholder="Digite o nome do evento"
                />
              </div>
            </Card>

            <StepPagamento {...props} />
          </>
        )}
      </main>

      <div className="fixed bottom-0 left-0 right-0 bg-white border-t p-4 z-20">
        <div className="max-w-4xl mx-auto flex justify-end">
          <Button
            onClick={salvar}
            disabled={salvando || carregando}
            className="bg-indigo-600 hover:bg-indigo-700 w-full md:w-64"
          >
            {salvando ? (
              "Salvando..."
            ) : (
              <span className="flex items-center gap-2">
                <Link2 size={18} /> {idEdicao ? "Salvar alterações" : "Gerar link"}
              </span>
            )}
          </Button>
        </div>
      </div>

      {linkGerado && (
        <LinkGerado
          token={linkGerado.token}
          expiraEm={linkGerado.expiraEm}
          onClose={() => router.push("/propostas")}
        />
      )}
    </div>
  );
}
