export interface CriarReservaPresencialRequest {
  nomeCliente: string;
  telefoneCliente: string;
  cpfCliente?: string;
  placaVeiculo: string;
  marcaVeiculo?: string;
  modeloVeiculo?: string;
  corVeiculo?: string;
  /** Pessoas que vêm com o veículo (1 a 50). */
  qtdPessoas?: number;
  tipoVaga: string;
  dataEntrada: string;
  dataSaidaPrevista: string;
  qtdDias: number;
  observacoes?: string;
  reservaFutura?: boolean;
  /** Confirmação do admin para reservar mesmo sem vagas no dia (o back responde 409 SEM_VAGAS sem ela). */
  permitirExcedente?: boolean;
}
