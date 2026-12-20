export interface Reserva {
  id: number;
  nomeCliente: string;
  telefoneCliente: string;
  cpfCliente?: string;
  placaVeiculo?: string;
  marcaVeiculo?: string;
  modeloVeiculo?: string;
  corVeiculo?: string;
  qtdPessoas?: number;
  tipoVaga: string;
  dataEntrada: string;
  qtdDias: number;
  dataSaidaPrevista: string;
  valorDiaria: number;
  valorTotal: number;
  descontoAplicado: number;
  valorHorasAdicionais: number;
  valorFinal: number;
  comTraslado?: boolean;
  valorTraslado?: number;
  formaPagamento?: string;
  pago: boolean;
  status: string;
  origem: string;
  /** Criada com o dia lotado, com confirmação do admin. */
  excedente?: boolean;
  dataCheckin?: string;
  dataCheckout?: string;
  observacoes?: string;
  dataCriacao: string;
}
