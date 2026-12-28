// Validações das etapas da venda, compartilhadas entre o wizard do vendedor
// (/venda) e o link público do cliente (/proposta/[token]).
//
// `estrito` liga regras extras (dígito do CPF, formato de e-mail, datas,
// DDD no telefone). Usado no link do cliente; o wizard do vendedor continua
// com as regras de antes.

import { VendaFormData } from "./types";
import {
  documentoEstrangeiroValido,
  telefoneInternacionalValido,
  emailGenerico,
} from "./documentoEstrangeiro";
import {
  PLANO_FAMILIA,
  FORMAS_PAGAMENTO_ADESAO,
  idadeEmAnos,
} from "./planoMensal";

export type Etapa =
  | "contrato"
  | "titular"
  | "cotitular"
  | "dependentes"
  | "endereco"
  | "pagamento"
  | "pagamento_mensal";

export function isFilled(value: unknown) {
  return String(value ?? "").trim() !== "";
}

export function parseMoneyLike(value: unknown) {
  if (typeof value === "number") return value;
  if (typeof value !== "string") return 0;

  const cleaned = value
    .replace(/[R$\s]/g, "")
    .replace(/\./g, "")
    .replace(",", ".");

  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function cpfValido(valor: unknown) {
  const cpf = String(valor ?? "").replace(/\D/g, "");
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;

  const digito = (base: string) => {
    let soma = 0;
    for (let i = 0; i < base.length; i++) {
      soma += Number(base[i]) * (base.length + 1 - i);
    }
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };

  return (
    digito(cpf.slice(0, 9)) === Number(cpf[9]) &&
    digito(cpf.slice(0, 10)) === Number(cpf[10])
  );
}

export function emailValido(valor: unknown) {
  return /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/.test(String(valor ?? "").trim());
}

export function dataValida(valor: unknown) {
  const str = String(valor ?? "").trim();
  const m = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;

  const [ano, mes, dia] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const data = new Date(Date.UTC(ano, mes - 1, dia));
  if (
    data.getUTCFullYear() !== ano ||
    data.getUTCMonth() !== mes - 1 ||
    data.getUTCDate() !== dia
  ) {
    return false;
  }
  return ano >= 1900 && data.getTime() <= Date.now();
}

function telefoneBrasilValido(valor: unknown) {
  const digitos = String(valor ?? "").replace(/\D/g, "");
  return digitos.length >= 10 && digitos.length <= 13;
}

function nomeCompleto(valor: unknown) {
  return String(valor ?? "").trim().split(/\s+/).filter(Boolean).length >= 2;
}

/**
 * Valida uma etapa. Devolve a mensagem de erro ou null se estiver tudo certo.
 */
export function validarEtapa(
  etapa: Etapa,
  formData: VendaFormData,
  opcoes: { estrito?: boolean } = {}
): string | null {
  const estrito = Boolean(opcoes.estrito);
  const estrangeiro = Boolean(formData.estrangeiro);

  // ---------------- CONTRATO ----------------
  if (etapa === "contrato") {
    const isDigital = formData.tipoEnvioContrato === "Digital";
    const tipoVenda = String(formData.tipoVenda || "").trim().toLowerCase();

    const mensal = formData.modeloPlano === "MENSAL";
    if (!mensal && !isDigital && tipoVenda === "presencial" && !isFilled(formData.numeroContrato)) {
      return "Preencha o número do contrato para venda presencial.";
    }
    if (!isFilled(formData.tipoVenda)) {
      return "Selecione a modalidade da venda.";
    }
  }

  // ---------------- TITULAR ----------------
  if (etapa === "titular") {
    if (!isFilled(formData.nomeTitular)) return "Preencha o nome do titular.";
    if (estrito && !nomeCompleto(formData.nomeTitular)) {
      return "Preencha o nome completo do titular (nome e sobrenome).";
    }

    if (!isFilled(formData.cpfTitular)) {
      return estrangeiro
        ? "Preencha o documento do titular."
        : "Preencha o CPF do titular.";
    }
    if (estrangeiro && !documentoEstrangeiroValido(formData.cpfTitular)) {
      return "Documento do titular inválido. Informe ao menos 4 caracteres.";
    }
    if (estrito && !estrangeiro && !cpfValido(formData.cpfTitular)) {
      return "CPF do titular inválido. Confira os números.";
    }

    if (!isFilled(formData.telefoneTitular)) return "Preencha o telefone do titular.";
    if (estrangeiro && !telefoneInternacionalValido(formData.telefoneTitular)) {
      return "Telefone do titular inválido. Informe com o código do país.";
    }
    if (estrito && !estrangeiro && !telefoneBrasilValido(formData.telefoneTitular)) {
      return "Telefone do titular inválido. Informe com DDD.";
    }

    if (!isFilled(formData.emailTitular)) return "Preencha o e-mail do titular.";
    if (
      estrangeiro &&
      formData.tipoEnvioContrato === "Digital" &&
      emailGenerico(formData.emailTitular)
    ) {
      return "Cliente estrangeiro recebe o contrato por e-mail. Informe o e-mail real do titular.";
    }
    if (
      estrito &&
      (!emailValido(formData.emailTitular) || emailGenerico(formData.emailTitular))
    ) {
      return "E-mail do titular inválido. Confira (ex.: nome@gmail.com).";
    }

    if (!isFilled(formData.dataNascimentoTitular)) {
      return "Preencha a data de nascimento do titular.";
    }
    if (estrito && !dataValida(formData.dataNascimentoTitular)) {
      return "Data de nascimento do titular inválida.";
    }

    if (!isFilled(formData.estadoCivilTitular)) return "Preencha o estado civil do titular.";
    if (!isFilled(formData.profissaoTitular)) return "Preencha a profissão do titular.";
  }

  // ---------------- CO-TITULAR (opcional; se começar, vira obrigatório) ----------------
  if (etapa === "cotitular") {
    const iniciouCoTitular =
      isFilled(formData.nomeCoTitular) ||
      isFilled(formData.cpfCoTitular) ||
      isFilled(formData.rgCoTitular) ||
      isFilled(formData.telefoneCoTitular) ||
      isFilled(formData.dataNascimentoCoTitular) ||
      isFilled(formData.emailCoTitular) ||
      isFilled(formData.profissaoCoTitular);

    if (iniciouCoTitular) {
      if (!isFilled(formData.nomeCoTitular)) return "Preencha o nome do co-titular.";
      if (estrito && !nomeCompleto(formData.nomeCoTitular)) {
        return "Preencha o nome completo do co-titular (nome e sobrenome).";
      }

      if (!isFilled(formData.cpfCoTitular)) {
        return estrangeiro
          ? "Preencha o documento do co-titular."
          : "Preencha o CPF do co-titular.";
      }
      if (estrangeiro && !documentoEstrangeiroValido(formData.cpfCoTitular)) {
        return "Documento do co-titular inválido. Informe ao menos 4 caracteres.";
      }
      if (estrito && !estrangeiro && !cpfValido(formData.cpfCoTitular)) {
        return "CPF do co-titular inválido. Confira os números.";
      }

      if (!isFilled(formData.telefoneCoTitular)) return "Preencha o telefone do co-titular.";
      if (estrangeiro && !telefoneInternacionalValido(formData.telefoneCoTitular)) {
        return "Telefone do co-titular inválido. Informe com o código do país.";
      }
      if (estrito && !estrangeiro && !telefoneBrasilValido(formData.telefoneCoTitular)) {
        return "Telefone do co-titular inválido. Informe com DDD.";
      }

      if (!isFilled(formData.dataNascimentoCoTitular)) {
        return "Preencha a data de nascimento do co-titular.";
      }
      if (estrito && !dataValida(formData.dataNascimentoCoTitular)) {
        return "Data de nascimento do co-titular inválida.";
      }

      if (estrito && isFilled(formData.emailCoTitular) && !emailValido(formData.emailCoTitular)) {
        return "E-mail do co-titular inválido. Corrija ou deixe em branco.";
      }
    }
  }

  // ---------------- DEPENDENTES ----------------
  if (etapa === "dependentes") {
    for (let i = 1; i <= 4; i++) {
      const nome = formData[`nomeDependente${i}`];
      const doc = formData[`cpfDependente${i}`];
      const tel = formData[`telefoneDependente${i}`];
      const nasc = formData[`dataNascimentoDependente${i}`];

      if (estrangeiro && isFilled(doc) && !documentoEstrangeiroValido(doc)) {
        return `Documento do dependente ${i} inválido. Informe ao menos 4 caracteres.`;
      }
      if (estrangeiro && isFilled(tel) && !telefoneInternacionalValido(tel)) {
        return `Telefone do dependente ${i} inválido. Informe com o código do país.`;
      }

      if (estrito) {
        const algumCampo = [doc, tel, nasc, formData[`parentescoDependente${i}`]].some(isFilled);
        if (!isFilled(nome) && algumCampo) return `Preencha o nome do dependente ${i}.`;
        if (!estrangeiro && isFilled(doc) && !cpfValido(doc)) {
          return `CPF do dependente ${i} inválido. Confira ou deixe em branco.`;
        }
        if (isFilled(nasc) && !dataValida(nasc)) {
          return `Data de nascimento do dependente ${i} inválida.`;
        }
        if (!estrangeiro && isFilled(tel) && !telefoneBrasilValido(tel)) {
          return `Telefone do dependente ${i} inválido. Informe com DDD.`;
        }
      }
    }
  }

  // ---------------- ENDEREÇO ----------------
  if (etapa === "endereco") {
    // Estrangeiro mora fora: CEP, bairro e estado do Brasil não se aplicam
    if (!estrangeiro && !isFilled(formData.cep)) return "Preencha o CEP.";
    if (estrito && !estrangeiro && String(formData.cep).replace(/\D/g, "").length !== 8) {
      return "CEP inválido. Informe os 8 números.";
    }
    if (!isFilled(formData.rua)) return "Preencha a rua e o número.";
    if (!estrangeiro && !isFilled(formData.bairro)) return "Preencha o bairro.";
    if (!isFilled(formData.cidade)) return "Preencha a cidade.";
    if (!estrangeiro && !isFilled(formData.estado)) return "Preencha o estado.";
  }

  // ---------------- PAGAMENTO ----------------
  if (etapa === "pagamento") {
    if (!isFilled(formData.tipoContratoNome)) return "Selecione o plano.";

    const tipoEntrada = String(formData.tipoEntrada || "COM_ENTRADA").toUpperCase();
    const valorEntrada = parseMoneyLike(formData.valorEntrada);

    if (tipoEntrada === "COM_ENTRADA") {
      if (!isFilled(formData.valorEntrada) || !Number.isFinite(valorEntrada) || valorEntrada <= 0) {
        return "Informe uma entrada maior que zero.";
      }
      if (!isFilled(formData.formaDePagamentoEntradaNome)) {
        return "Selecione a forma de pagamento da entrada.";
      }
    }

    if (!isFilled(formData.valorTotalPlano)) return "Selecione uma opção na tabela do plano.";
    if (!isFilled(formData.formaDePagamentoNome)) return "Selecione a forma de pagamento do plano.";

    // A Omie não emite boleto pra cliente estrangeiro (sem CPF)
    if (
      estrangeiro &&
      (/boleto/i.test(String(formData.formaDePagamentoNome)) ||
        /boleto/i.test(String(formData.formaDePagamentoEntradaNome)))
    ) {
      return "Cliente estrangeiro não pode pagar por boleto. Escolha Pix ou outra forma.";
    }
  }

  // ---------------- PLANO FAMÍLIA MENSAL ----------------
  // Regras a mais do plano mensal (o boleto da mensalidade sai no nome do titular)
  if (formData.modeloPlano === "MENSAL") {
    const erroMensal = validarRegrasMensal(etapa, formData);
    if (erroMensal) return erroMensal;
  }

  return null;
}

function validarRegrasMensal(etapa: Etapa, formData: VendaFormData): string | null {
  if (etapa === "titular") {
    if (formData.estrangeiro) {
      return "O Plano Família mensal ainda não aceita cliente estrangeiro (a mensalidade é boleto, que exige CPF).";
    }
    if (!cpfValido(formData.cpfTitular)) {
      return "CPF do titular inválido. O boleto da mensalidade precisa de CPF válido.";
    }
    if (!emailValido(formData.emailTitular) || emailGenerico(formData.emailTitular)) {
      return "Informe o e-mail real do titular: os boletos da mensalidade vão por e-mail.";
    }
  }

  if (etapa === "dependentes") {
    for (let i = 1; i <= 4; i++) {
      if (!isFilled(formData[`nomeDependente${i}`])) continue;
      const nasc = String(formData[`dataNascimentoDependente${i}`] || "");
      const idade = idadeEmAnos(nasc);
      if (idade === null) {
        return `Informe a data de nascimento do dependente ${i}: no Plano Família só entram filhos menores de 18 anos.`;
      }
      if (idade >= 18) {
        return `O dependente ${i} tem 18 anos ou mais. Filho maior de idade precisa de assinatura própria.`;
      }
    }
  }

  if (etapa === "endereco") {
    if (String(formData.cep || "").replace(/\D/g, "").length !== 8) {
      return "CEP inválido (8 números): o boleto exige o endereço do titular.";
    }
    if (!isFilled(formData.bairro) || !isFilled(formData.estado)) {
      return "Preencha bairro e estado: o boleto exige o endereço completo.";
    }
  }

  if (etapa === "pagamento_mensal") {
    const adesao = Number(formData.valorAdesao);
    if (!PLANO_FAMILIA.opcoesAdesao.includes(adesao)) {
      return `Escolha o valor da adesão (${PLANO_FAMILIA.opcoesAdesao.map((v) => `R$ ${v}`).join(", ")}).`;
    }
    if (!FORMAS_PAGAMENTO_ADESAO.includes(String(formData.formaPagamentoAdesao || ""))) {
      return "Selecione como o cliente pagou a adesão.";
    }

    if (!PLANO_FAMILIA.diasVencimento.includes(Number(formData.diaVencimento))) {
      return "Escolha o dia do vencimento (5, 10 ou 20).";
    }
  }

  return null;
}
