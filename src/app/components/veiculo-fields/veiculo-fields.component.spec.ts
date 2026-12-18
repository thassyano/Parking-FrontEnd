import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AbstractControl, FormControl, FormGroup } from '@angular/forms';
import { criarQtdPessoasControl } from '../../core/utils/reservation/qtd-pessoas';
import { VeiculoFieldsComponent } from './veiculo-fields.component';

@Component({
  imports: [VeiculoFieldsComponent],
  template: `<app-veiculo-fields [group]="group" />`,
})
class HostComponent {
  group = new FormGroup<Record<string, AbstractControl>>({
    marcaVeiculo: new FormControl(''),
    modeloVeiculo: new FormControl(''),
    corVeiculo: new FormControl(''),
  });
}

describe('VeiculoFieldsComponent - quantidade de pessoas', () => {
  let fixture: ComponentFixture<HostComponent>;

  const campoPessoas = () =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[inputmode="numeric"]');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
  });

  it('não mostra o campo quando o grupo não tem qtdPessoas (ex.: edição pelo cliente)', () => {
    expect(campoPessoas()).toBeNull();
  });

  it('mostra o campo e guarda só números quando o grupo tem qtdPessoas', () => {
    fixture.componentInstance.group.addControl('qtdPessoas', criarQtdPessoasControl());
    fixture.detectChanges();

    const input = campoPessoas()!;
    expect(input).toBeTruthy();

    input.value = '3a';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(input.value).toBe('3');
    expect(fixture.componentInstance.group.get('qtdPessoas')!.value).toBe(3);
  });

  it('mostra erro quando a quantidade fica inválida e o campo foi tocado', () => {
    const ctrl = criarQtdPessoasControl();
    fixture.componentInstance.group.addControl('qtdPessoas', ctrl);
    fixture.detectChanges();

    const input = campoPessoas()!;
    input.value = '0';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(ctrl.invalid).toBeTrue();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Informe a quantidade de pessoas');
  });
});
