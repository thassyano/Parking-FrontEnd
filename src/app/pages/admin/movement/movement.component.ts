import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Movimentacao } from '../../../core/models/movimentacao/movimentacao.model';
import { MovimentacaoService } from '../../../core/services/movimentacao/movimentacao.service';
import { juntarDataHora, paraDataLocalISO } from '../../../core/utils/date/local-date';

/**
 * Movimentação: entradas e saídas previstas num período (data e hora).
 * Dá para consultar na tela e baixar a planilha, sem precisar consultar o banco.
 */
@Component({
  selector: 'app-movement',
  imports: [DatePipe, ReactiveFormsModule, RouterLink],
  templateUrl: './movement.component.html',
  styleUrl: './movement.component.css',
})
export class MovementComponent implements OnInit {
  private readonly movimentacaoService = inject(MovimentacaoService);

  protected readonly loading = signal(false);
  protected readonly exportLoading = signal(false);
  protected readonly erro = signal('');
  protected readonly resultado = signal<Movimentacao | null>(null);

  protected readonly filtroForm = new FormGroup({
    dataInicio: new FormControl('', [Validators.required]),
    horaInicio: new FormControl('00:00', [Validators.required]),
    dataFim: new FormControl('', [Validators.required]),
    horaFim: new FormControl('23:59', [Validators.required]),
  });

  ngOnInit(): void {
    this.aplicarPeriodo(0, 0);
    this.consultar();
  }

  /** Atalhos: `dias` a partir de hoje (0 = hoje) por `duracao` dias seguidos, dia inteiro. */
  /** Mesmas cores/rótulos dos status do dashboard e do detalhe da reserva. */
  protected classeStatus(status: string): string {
    const map: Record<string, string> = {
      Pendente: 'badge--pendente',
      Confirmada: 'badge--confirmada',
      CheckinRealizado: 'badge--checkin',
      CheckoutRealizado: 'badge--checkout',
      Cancelada: 'badge--cancelada',
    };
    return map[status] ?? '';
  }

  protected rotuloStatus(status: string): string {
    const map: Record<string, string> = {
      CheckinRealizado: 'Check-in Realizado',
      CheckoutRealizado: 'Check-out Realizado',
    };
    return map[status] ?? status;
  }

  protected aplicarPeriodo(dias: number, duracao: number): void {
    const inicio = new Date();
    inicio.setDate(inicio.getDate() + dias);
    const fim = new Date(inicio);
    fim.setDate(fim.getDate() + duracao);

    this.filtroForm.patchValue({
      dataInicio: paraDataLocalISO(inicio),
      horaInicio: '00:00',
      dataFim: paraDataLocalISO(fim),
      horaFim: '23:59',
    });
  }

  protected atalho(dias: number, duracao: number): void {
    this.aplicarPeriodo(dias, duracao);
    this.consultar();
  }

  private periodo(): { inicio: string; fim: string } | null {
    if (this.filtroForm.invalid) {
      this.erro.set('Selecione as datas e os horários');
      return null;
    }

    const { dataInicio, horaInicio, dataFim, horaFim } = this.filtroForm.getRawValue();
    const inicio = juntarDataHora(dataInicio!, horaInicio!);
    const fim = juntarDataHora(dataFim!, horaFim!, true);

    if (fim < inicio) {
      this.erro.set('O fim do período deve ser depois do início');
      return null;
    }

    this.erro.set('');
    return { inicio, fim };
  }

  protected consultar(): void {
    const periodo = this.periodo();
    if (!periodo) return;

    this.loading.set(true);
    this.resultado.set(null);

    this.movimentacaoService.obter(periodo).subscribe({
      next: (data) => {
        this.resultado.set(data);
        this.loading.set(false);
      },
      error: (err) => {
        this.erro.set(err.error?.message || 'Erro ao consultar a movimentação');
        this.loading.set(false);
      },
    });
  }

  protected exportarExcel(): void {
    const periodo = this.periodo();
    if (!periodo) return;

    this.exportLoading.set(true);
    this.movimentacaoService.exportarExcel(periodo).subscribe({
      next: (blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `movimentacao-${periodo.inicio}-a-${periodo.fim}`.replace(/:/g, '-') + '.xlsx';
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
