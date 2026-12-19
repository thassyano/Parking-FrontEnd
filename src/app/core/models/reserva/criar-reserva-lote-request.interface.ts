import {
  CarroLoteRequest,
  CarroPresencialLoteRequest,
} from './carros/carro-lote-request.interface';

export interface CriarReservaLoteOnlineRequest {
  nomeCliente: string;
  telefoneCliente: string;
  cpfCliente?: string;
  carros: CarroLoteRequest[];
}

export interface CriarReservaLotePresencialRequest {
  nomeCliente: string;
  telefoneCliente: string;
  cpfCliente?: string;
  carros: CarroPresencialLoteRequest[];
  /** Confirmação do admin para reservar mesmo sem vagas (vale para todos os veículos do lote). */
  permitirExcedente?: boolean;
}
