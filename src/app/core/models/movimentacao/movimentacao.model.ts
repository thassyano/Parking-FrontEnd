export interface MovimentacaoItem {
  reservaId: number;
  nomeCliente: string;
  telefoneCliente: string;
  placaVeiculo?: string;
  marcaVeiculo?: string;
  modeloVeiculo?: string;
  corVeiculo?: string;
  qtdPessoas: number;
  tipoVaga: string;
  dataEntrada: string;
  dataSaidaPrevista: string;
  status: string;
  observacoes?: string;
}

export interface Movimentacao {
  inicio: string;
  fim: string;
  totalEntradas: number;
  totalSaidas: number;
  totalPessoasEntradas: number;
  totalPessoasSaidas: number;
  entradas: MovimentacaoItem[];
  saidas: MovimentacaoItem[];
}

export interface MovimentacaoFiltro {
  inicio: string;
  fim: string;
}
