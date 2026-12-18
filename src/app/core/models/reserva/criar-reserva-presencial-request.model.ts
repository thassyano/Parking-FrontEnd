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
}
