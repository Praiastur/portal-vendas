export interface VendaFormData {
  // --- Contrato ---
  numeroContrato: string;
  tipoContratoNome: string;
  valorTotalPlano: string;
  tipoVenda: string;

  // --- Regra da negociação ---
  tipoEntrada: "COM_ENTRADA" | "SEM_ENTRADA" | "ISENTA";
  valorSaldo?: string;
  ajustarParcelasPlano?: boolean;

  // --- Tipo envio contrato ---
  tipoEnvioContrato?: "Digital" | "Manual";

  // --- Estrangeiro (América Latina): vale pro titular e é herdado por co-titular e dependentes ---
  estrangeiro?: boolean;
  paisEstrangeiro?: string;

  // --- Titular ---
  nomeTitular: string;
  cpfTitular: string;
  rgTitular: string;
  sexoTitular: string;
  dataNascimentoTitular: string;
  telefoneTitular: string;
  estadoCivilTitular: string;
  profissaoTitular: string;
  emailTitular: string;

  // --- Co-Titular ---
  nomeCoTitular: string;
  cpfCoTitular: string;
  rgCoTitular: string;
  sexoCoTitular: string;
  dataNascimentoCoTitular: string;
  telefoneCoTitular: string;
  emailCoTitular: string;
  profissaoCoTitular: string;

  // --- Endereço ---
  cep: string;
  rua: string;
  bairro: string;
  cidade: string;
  estado: string;

  // --- Financeiro ---
  valorEntrada: string;
  formaDePagamentoEntradaNome: string;
  valorParcela: string;
  formaDePagamentoNome: string;
  detalhesParcelamento: string;
  obsPagamento: string;

  // --- Plano Família mensal (adesão + mensalidades) ---
  // PARCELADO = planos de sempre (Bronze/Prata/Ouro/Diamante); MENSAL = Plano Família
  modeloPlano?: "PARCELADO" | "MENSAL";
  planoMensal?: "FAMILIA";
  // Só quando um administrador vende: "SUPERVISOR:12" ou "VENDEDOR:18"
  vendidoPor?: string;
  vendidoPorNome?: string;
  valorAdesao?: string; // "299" (comissão do vendedor)
  formaPagamentoAdesao?: string; // paga na hora da venda
  formaCobrancaMensal?: string; // "Boleto"
  diaVencimento?: string; // "5" | "10" | "20" (1ª mensalidade no mês seguinte)

  // --- Dinâmico ---
  [key: string]: any;

  // --- Evento ---
  evento?: string;
}

export interface StepProps {
  formData: VendaFormData;
  handleChange: (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >
  ) => void;
  setFormData: React.Dispatch<React.SetStateAction<VendaFormData>>;
  // Link público da proposta (/proposta/[token]): sem consulta de CPF e com
  // textos voltados ao cliente.
  modoPublico?: boolean;
}
