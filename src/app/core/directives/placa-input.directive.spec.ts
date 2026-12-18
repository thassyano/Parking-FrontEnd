import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { PlacaInputDirective } from './placa-input.directive';

@Component({
  imports: [ReactiveFormsModule, PlacaInputDirective],
  template: `<input appPlaca [formControl]="placa" />`,
})
class HostComponent {
  placa = new FormControl('');
}

describe('PlacaInputDirective', () => {
  let fixture: ComponentFixture<HostComponent>;
  let input: HTMLInputElement;

  function digitar(texto: string): void {
    input.value = texto;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  }

  beforeEach(() => {
    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    input = fixture.nativeElement.querySelector('input');
  });

  it('não deixa espaço nem caractere especial, nem no começo, meio ou fim', () => {
    digitar(' ab c-1d 2*3 ');
    expect(input.value).toBe('ABC1D23');
    expect(fixture.componentInstance.placa.value).toBe('ABC1D23');
  });

  it('coloca em maiúsculas e limita a 7 caracteres', () => {
    digitar('abc1234999');
    expect(input.value).toBe('ABC1234');
    expect(fixture.componentInstance.placa.value).toBe('ABC1234');
  });

  it('mantém o valor quando já está no padrão', () => {
    digitar('ABC1D23');
    expect(input.value).toBe('ABC1D23');
    expect(fixture.componentInstance.placa.value).toBe('ABC1D23');
  });

  it('limita o tamanho no próprio campo', () => {
    expect(input.getAttribute('maxlength')).toBe('7');
  });
});
