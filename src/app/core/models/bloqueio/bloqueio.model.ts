export interface Bloqueio {
  id: number;
  dataInicio: string;
  dataFim: string;
  motivo?: string;
  /** 'Coberta' ou 'Descoberta'. Vazio = bloqueio de todas as vagas. */
  tipoVaga?: string | null;
  ativo: boolean;
  criadoPor?: string;
  dataCriacao: string;
}

export interface CriarBloqueioRequest {
  dataInicio: string;
  dataFim: string;
  motivo?: string;
  /** 'Coberta' ou 'Descoberta'. Omitir bloqueia todas as vagas. */
  tipoVaga?: string;
}

/** Resposta pública usada pela tela do cliente. */
export interface BloqueioStatus {
  /** True só quando nenhum tipo de vaga pode ser reservado no período. */
  bloqueado: boolean;
  /** Tipos de vaga bloqueados no período (ex.: ['Coberta']); o cliente ainda pode reservar os demais. */
  tiposBloqueados?: string[];
  mensagem?: string;
  dataInicio?: string;
  dataFim?: string;
}
