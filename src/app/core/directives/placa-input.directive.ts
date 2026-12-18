import { Directive } from '@angular/core';
import { PLATE_LENGTH, sanitizePlate } from '../utils/reservation/reservation-utils';

/**
 * Padroniza o campo de placa: só letras e números, em maiúsculas, sem espaço nem caractere especial
 * (digitando ou colando). Funciona com formControl, ngModel ou input simples: quando o texto muda,
 * o valor é corrigido e o evento `input` é reemitido para o formulário receber o valor limpo.
 */
@Directive({
  selector: 'input[appPlaca]',
  host: {
    '(input)': 'onInput($event)',
    '[attr.maxlength]': 'maxLength',
    autocomplete: 'off',
    autocapitalize: 'characters',
    spellcheck: 'false',
  },
})
export class PlacaInputDirective {
  protected readonly maxLength = PLATE_LENGTH;

  protected onInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const { value } = sanitizePlate(input.value);
    if (value === input.value) return;

    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }
}
