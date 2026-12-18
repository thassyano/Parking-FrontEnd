import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { FechamentoCaixaResponse } from '../../../core/models/register/fechamento-caixa-response.model';
import { RegisterService } from '../../../core/services/register/register.service';
import { juntarDataHora, paraDataLocalISO } from '../../../core/utils/date/local-date';

@Component({
  selector: 'app-register',
  imports: [CurrencyPipe, DatePipe, ReactiveFormsModule],
  templateUrl: './register.component.html',
  styleUrl: './register.component.css',
})
export class RegisterComponent implements OnInit {
  private caixaService = inject(RegisterService);

  protected loading = signal(false);
  protected resultado = signal<FechamentoCaixaResponse | null>(null);
  protected erro = signal('');
  protected exportLoading = signal(false);

  /** Período do fechamento: data e horário de início e de fim do turno (por padrão, dias inteiros). */
  public filtroForm = new FormGroup({
    dataInicio: new FormControl('', [Validators.required]),
    horaInicio: new FormControl('00:00', [Validators.required]),
    dataFim: new FormControl('', [Validators.required]),
    horaFim: new FormControl('23:59', [Validators.required]),
  });

  ngOnInit() {
    const hoje = new Date();
    const dataFim = paraDataLocalISO(hoje);
    const dataInicio = paraDataLocalISO(new Date(hoje.getFullYear(), hoje.getMonth(), 1));

    this.filtroForm.patchValue({ dataInicio, dataFim });
  }

  /** Data e hora de início/fim no formato da API; `null` quando o fim é anterior ao início. */
  private periodo(): { dataInicio: string; dataFim: string } | null {
    const { dataInicio, horaInicio, dataFim, horaFim } = this.filtroForm.getRawValue();
    const inicio = juntarDataHora(dataInicio!, horaInicio!);
    const fim = juntarDataHora(dataFim!, horaFim!, true);
    return fim < inicio ? null : { dataInicio: inicio, dataFim: fim };
  }

  protected consultar() {
    if (this.filtroForm.invalid) {
      this.erro.set('Selecione as datas e os horários');
      return;
    }

    const periodo = this.periodo();
    if (!periodo) {
      this.erro.set('O fim do turno deve ser depois do início');
      return;
    }

    this.loading.set(true);
    this.erro.set('');
    this.resultado.set(null);

    this.caixaService.fechamento(periodo).subscribe({
      next: (data) => {
        this.resultado.set(data);
        this.loading.set(false);
      },
      error: (err) => {
        this.erro.set(err.error?.message || 'Erro ao consultar caixa');
        this.loading.set(false);
      },
    });
  }

  protected exportarExcel() {
    if (this.filtroForm.invalid) {
      this.erro.set('Selecione as datas e os horários');
      return;
    }

    const periodo = this.periodo();
    if (!periodo) {
      this.erro.set('O fim do turno deve ser depois do início');
      return;
    }

    const { dataInicio, horaInicio, dataFim, horaFim } = this.filtroForm.getRawValue();

    this.erro.set('');
    this.exportLoading.set(true);
    this.caixaService.exportarExcel(periodo).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `fechamento-${dataInicio}_${horaInicio}-a-${dataFim}_${horaFim}`.replace(/:/g, '-') + '.xlsx';
        a.click();
        window.URL.revokeObjectURL(url);
        this.exportLoading.set(false);
      },
      error: (err) => {
        this.erro.set(err.error?.message || 'Erro ao exportar');
        this.exportLoading.set(false);
      },
    });
  }
}
