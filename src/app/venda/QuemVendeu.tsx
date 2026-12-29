"use client";

import { useEffect, useState } from "react";
import api from "@/service/api";

type Supervisor = { id: number; nome: string; telefone?: string | null; ativo: boolean };
type Vendedor = {
  id: number;
  nome_completo: string;
  telefone?: string | null;
  ativo: boolean;
  id_supervisor?: number | null;
  nome_supervisor?: string | null;
};
type Opcao = { valor: string; nome: string; texto: string; bloqueado: boolean };

/** Só para administradores no Plano Família: de quem é a venda (e a comissão). */
export function QuemVendeu({
  valor,
  onEscolher,
}: {
  valor: string;
  onEscolher: (valor: string, nome: string) => void;
}) {
  const [supervisores, setSupervisores] = useState<Opcao[]>([]);
  const [vendedores, setVendedores] = useState<Opcao[]>([]);
  const [situacao, setSituacao] = useState<"carregando" | "ok" | "erro">("carregando");

  useEffect(() => {
    let ativo = true;
    Promise.all([api.get<Supervisor[]>("/api/admin/supervisores"), api.get<Vendedor[]>("/api/admin/vendedores")])
      .then(([s, v]) => {
        if (!ativo) return;
        const aviso = (tel?: string | null) => (tel ? "" : " - sem celular no cadastro");
        setSupervisores(
          s.data
            .filter((x) => x.ativo)
            .map((x) => ({
              valor: `SUPERVISOR:${x.id}`,
              nome: x.nome,
              texto: x.nome + aviso(x.telefone),
              bloqueado: !x.telefone,
            }))
        );
        setVendedores(
          v.data
            .filter((x) => x.ativo && x.id_supervisor)
            .map((x) => ({
              valor: `VENDEDOR:${x.id}`,
              nome: x.nome_completo,
              texto: `${x.nome_completo} (supervisor: ${x.nome_supervisor || "-"})${aviso(x.telefone)}`,
              bloqueado: !x.telefone,
            }))
        );
        setSituacao("ok");
      })
      .catch(() => ativo && setSituacao("erro"));
    return () => {
      ativo = false;
    };
  }, []);

  const opcoes = (lista: Opcao[]) =>
    lista.map((o) => (
      <option key={o.valor} value={o.valor} disabled={o.bloqueado}>
        {o.texto}
      </option>
    ));

  return (
    <div className="px-6 pt-4">
      <label htmlFor="vendidoPor" className="text-sm font-medium text-gray-700">
        Quem vendeu?
      </label>
      <select
        id="vendidoPor"
        value={valor}
        disabled={situacao !== "ok"}
        onChange={(e) => {
          const escolhido = [...supervisores, ...vendedores].find((o) => o.valor === e.target.value);
          onEscolher(e.target.value, escolhido?.nome || "");
        }}
        className="mt-1 w-full rounded-lg border bg-white p-2.5 text-gray-900 outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
      >
        <option value="">{situacao === "carregando" ? "Carregando..." : "Selecione..."}</option>
        <optgroup label="Supervisores">{opcoes(supervisores)}</optgroup>
        <optgroup label="Vendedores">{opcoes(vendedores)}</optgroup>
      </select>
      {situacao === "erro" ? (
        <p className="mt-1 text-xs text-red-600">Não deu para carregar a equipe. Atualize a página.</p>
      ) : (
        <p className="mt-1 text-xs text-gray-500">
          A comissão vai para o supervisor dessa pessoa, e é ela quem recebe o contrato para assinar.
        </p>
      )}
    </div>
  );
}
