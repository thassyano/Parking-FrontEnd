import { FormControl, Validators } from '@angular/forms';

export const QTD_PESSOAS_MIN = 1;
export const QTD_PESSOAS_MAX = 50;

/** Controle da quantidade de pessoas que vêm com o veículo: obrigatório, inteiro de 1 a 50. */
export function criarQtdPessoasControl(valor: number | null = null): FormControl<number | null> {
  return new FormControl<number | null>(valor, [
    Validators.required,
    Validators.min(QTD_PESSOAS_MIN),
    Validators.max(QTD_PESSOAS_MAX),
    Validators.pattern(/^\d+$/),
  ]);
}

export const MENSAGEM_QTD_PESSOAS = `Informe a quantidade de pessoas (de ${QTD_PESSOAS_MIN} a ${QTD_PESSOAS_MAX}).`;
