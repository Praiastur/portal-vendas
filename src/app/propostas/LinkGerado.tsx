"use client";

import { useState } from "react";
import { Copy, Check, MessageCircle, X } from "lucide-react";
import { toast } from "sonner";

// Mostra o link recém-gerado. O link só aparece aqui, na hora: o sistema guarda
// apenas um hash do token. Se perder, é só gerar um novo (o anterior para de valer).
export function LinkGerado({
  token,
  expiraEm,
  onClose,
}: {
  token: string;
  expiraEm?: string;
  onClose: () => void;
}) {
  const [copiado, setCopiado] = useState(false);
  const link = `${window.location.origin}/proposta/${token}`;

  const validade = expiraEm
    ? new Date(expiraEm).toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  const mensagem =
    `Olá! Segue o link da sua proposta da Praiastur. ` +
    `Confira as condições e preencha seus dados para gerarmos o contrato: ${link}` +
    (validade ? ` (válido até ${validade})` : "");

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopiado(true);
      toast.success("Link copiado!");
    } catch {
      toast.error("Não foi possível copiar. Selecione o link e copie manualmente.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md p-6 shadow-xl">
        <div className="flex justify-between items-start mb-3">
          <h2 className="text-lg font-bold text-gray-900">Link da proposta</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600" aria-label="Fechar">
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="text-sm text-gray-600 mb-3">
          Envie para o cliente. {validade && <>Válido até <b>{validade}</b>. </>}
          Depois que o cliente enviar os dados, o link para de funcionar.
        </p>

        <div className="rounded-xl border border-gray-200 bg-gray-50 p-3 text-xs text-gray-800 break-all select-all">
          {link}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
          <button
            onClick={copiar}
            className="flex items-center justify-center gap-2 rounded-xl border border-gray-300 py-3 text-sm font-bold text-gray-800 hover:bg-gray-50"
          >
            {copiado ? <Check className="h-4 w-4 text-green-600" /> : <Copy className="h-4 w-4" />}
            {copiado ? "Copiado" : "Copiar link"}
          </button>

          <a
            href={`https://wa.me/?text=${encodeURIComponent(mensagem)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 rounded-xl bg-green-600 py-3 text-sm font-bold text-white hover:bg-green-700"
          >
            <MessageCircle className="h-4 w-4" /> Enviar no WhatsApp
          </a>
        </div>

        <p className="text-[11px] text-gray-500 mt-4">
          Por segurança, o link só aparece agora. Se perder, use “Novo link” na
          lista de propostas (o anterior deixa de valer).
        </p>
      </div>
    </div>
  );
}
