import { DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Bloqueio } from '../../core/models/bloqueio/bloqueio.model';
import { BloqueioService } from '../../core/services/bloqueio/bloqueio.service';

/**
 * Bloqueio de novas reservas ONLINE por período, de todas as vagas ou só de um tipo
 * (reservas presenciais continuam liberadas).
 * Cada bloqueio é independente: criar um novo não altera os existentes, e cada um é removido separadamente.
 */
@Component({
  selector: 'app-bloqueios-card',
  imports: [DatePipe, FormsModule],
  templateUrl: './bloqueios-card.component.html',
  styleUrl: './bloqueios-card.component.css',
})
export class BloqueiosCardComponent implements OnInit {
  private readonly bloqueioService = inject(BloqueioService);

  protected readonly bloqueios = signal<Bloqueio[]>([]);
  protected readonly isListLoading = signal(true);
  protected readonly showForm = signal(false);
  protected readonly isSaving = signal(false);
  protected readonly confirmandoRemocaoId = signal<number | null>(null);
  protected readonly erro = signal('');
  protected readonly sucesso = signal('');

  protected inicio = '';
  protected fim = '';
  protected motivo = '';
  protected tipoVaga = '';

  ngOnInit(): void {
    this.carregar();
  }

  protected abrirForm(): void {
    this.erro.set('');
    this.sucesso.set('');
    this.showForm.set(true);
  }

  protected fecharForm(): void {
    this.showForm.set(false);
    this.inicio = '';
    this.fim = '';
    this.motivo = '';
    this.tipoVaga = '';
    this.erro.set('');
  }

  protected criar(): void {
    if (!this.inicio || !this.fim) {
      this.erro.set('Informe a data e hora de início e de fim.');
      return;
    }
    if (new Date(this.fim) <= new Date(this.inicio)) {
      this.erro.set('O fim deve ser depois do início.');
      return;
    }

    this.isSaving.set(true);
    this.erro.set('');
    this.bloqueioService
      .criar({
        dataInicio: this.inicio,
        dataFim: this.fim,
        motivo: this.motivo.trim() || undefined,
        tipoVaga: this.tipoVaga || undefined,
      })
      .subscribe({
        next: () => {
          this.isSaving.set(false);
          const alvo = this.tipoVaga ? `de vaga ${this.tipoVaga.toLowerCase()}` : 'de todas as vagas';
          this.fecharForm();
          this.sucesso.set(`Reservas online ${alvo} bloqueadas para o período informado.`);
          this.carregar();
        },
        error: (err) => {
          this.isSaving.set(false);
          this.erro.set(err.error?.message ?? 'Erro ao criar o bloqueio.');
        },
      });
  }

  protected pedirConfirmacao(id: number): void {
    this.sucesso.set('');
    this.confirmandoRemocaoId.set(id);
  }

  protected cancelarConfirmacao(): void {
    this.confirmandoRemocaoId.set(null);
  }

  protected desbloquear(bloqueio: Bloqueio): void {
    this.isSaving.set(true);
    this.erro.set('');
    this.bloqueioService.remover(bloqueio.id).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.confirmandoRemocaoId.set(null);
        this.sucesso.set('Bloqueio removido. Reservas online liberadas nesse período.');
        this.carregar();
      },
      error: (err) => {
        this.isSaving.set(false);
        this.erro.set(err.error?.message ?? 'Erro ao remover o bloqueio.');
      },
    });
  }

  protected rotuloTipo(b: Bloqueio): string {
    return b.tipoVaga ? `Vaga ${b.tipoVaga.toLowerCase()}` : 'Todas as vagas';
  }

  protected emAndamento(b: Bloqueio): boolean {
    const agora = Date.now();
    return new Date(b.dataInicio).getTime() <= agora && new Date(b.dataFim).getTime() > agora;
  }

  private carregar(): void {
    this.bloqueioService.listar().subscribe({
      next: (data) => {
        this.bloqueios.set(data);
        this.isListLoading.set(false);
      },
      error: () => {
        this.bloqueios.set([]);
        this.isListLoading.set(false);
      },
    });
  }
}
