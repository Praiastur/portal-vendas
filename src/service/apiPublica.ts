import axios from "axios";

// Cliente HTTP do link público da proposta (/proposta/[token]).
// Separado do `api`: não envia o token do vendedor e não tem o interceptor
// que desloga em 401/403.
const apiPublica = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL,
  timeout: 20000,
});

export default apiPublica;
