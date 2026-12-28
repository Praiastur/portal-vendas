// Regras do Plano Família mensal no front (espelho de backend/services/planosMensais.js).

export const PLANO_FAMILIA = {
  chave: "FAMILIA" as const,
  nome: "Plano Família",
  opcoesAdesao: [299], // por enquanto só R$ 299 (decisão do Diego)
  valorMensalidade: 49.9,
  qtdMensalidades: 12,
  diasVencimento: [5, 10, 20],
  // Número do contrato gerado pelo sistema: PF + ano + sequência (ex.: PF26-00001)
  exemploNumero: `PF${String(new Date().getFullYear()).slice(-2)}-00001`,
};

export const FORMAS_PAGAMENTO_ADESAO = [
  "Pix",
  "Cartão de Crédito",
  "Cartão de Débito",
  "Dinheiro",
];

export const FORMAS_COBRANCA_MENSAL = ["Boleto"];

export function ehMensal(formData: { modeloPlano?: string }) {
  return formData.modeloPlano === "MENSAL";
}

export function formatarMoeda(valor: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(
    Number(valor) || 0
  );
}

export function totalPrimeiroAno(valorAdesao: unknown) {
  const adesao = Number(valorAdesao) || 0;
  return (
    Math.round(
      (adesao + PLANO_FAMILIA.valorMensalidade * PLANO_FAMILIA.qtdMensalidades) * 100
    ) / 100
  );
}

function isoLocal(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dia}`;
}

export function hojeISO() {
  return isoLocal(new Date());
}

// 1ª mensalidade: sempre no dia escolhido (5, 10 ou 20) do MÊS SEGUINTE ao da venda.
// O backend calcula do mesmo jeito; aqui é só para mostrar ao vendedor.
export function primeiraMensalidade(dia: unknown) {
  const d = Number(dia);
  if (!PLANO_FAMILIA.diasVencimento.includes(d)) return "";
  const hoje = new Date();
  return isoLocal(new Date(hoje.getFullYear(), hoje.getMonth() + 1, d));
}

export function idadeEmAnos(dataISO: string) {
  const m = String(dataISO || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const nasc = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const hoje = new Date();
  let idade = hoje.getFullYear() - nasc.getFullYear();
  const fez =
    hoje.getMonth() > nasc.getMonth() ||
    (hoje.getMonth() === nasc.getMonth() && hoje.getDate() >= nasc.getDate());
  if (!fez) idade -= 1;
  return idade;
}

// Lista as parcelas para mostrar ao vendedor (vencimentos mensais)
export function vencimentosMensalidades(primeiraISO: string) {
  const m = String(primeiraISO || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return [];
  const [ano, mes, dia] = [Number(m[1]), Number(m[2]) - 1, Number(m[3])];
  return Array.from({ length: PLANO_FAMILIA.qtdMensalidades }, (_, i) =>
    isoLocal(new Date(ano, mes + i, dia))
  );
}
