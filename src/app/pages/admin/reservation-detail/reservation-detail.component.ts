import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ReservationEditComponent } from '../../../components/reservation-edit/reservation-edit.component';
import { PlacaInputDirective } from '../../../core/directives/placa-input.directive';
import { ActivatedRoute } from '@angular/router';
import { CupomEntrada } from '../../../core/models/reserva/cupom-entrada.model';
import { CupomSaida } from '../../../core/models/reserva/cupom-saida.model';
import { PreviaCheckout } from '../../../core/models/reserva/previa-checkout.model';
import { Reserva } from '../../../core/models/reserva/reserva.model';
import { ReservaService } from '../../../core/services/reserva/reserva.service';
import { formatPermanenciaReserva } from '../../../core/utils/date/format-duration';
import { scrollToBottom } from '../../../core/utils/viewport/scroll-to-bottom';

@Component({
  selector: 'app-reservation-detail',
  imports: [FormsModule, CurrencyPipe, DatePipe, ReservationEditComponent, PlacaInputDirective],
  templateUrl: './reservation-detail.component.html',
  styleUrl: './reservation-detail.component.css',
})
export class ReservationDetailComponent implements OnInit {
  protected numeroRecibo(c: CupomSaida): string {
    const d = new Date(c.dataHoraEntrada);
    const ano = d.getFullYear();
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    return `${ano}${mes}${String(c.numero).padStart(6, '0')}`;
  }

  protected reserva = signal<Reserva | null>(null);
  protected loading = signal(true);
  protected actionLoading = signal(false);
  protected erro = signal('');
  protected sucesso = signal('');
  protected showPlacaForm = signal(false);
  protected showCheckoutForm = signal(false);
  protected cupomEntrada = signal<CupomEntrada | null>(null);
  protected cupomSaida = signal<CupomSaida | null>(null);
  protected showCancelarModal = signal(false);
  protected showCheckinConfirm = signal(false);
  protected agora = new Date();

  protected placaVeiculo = '';
  protected formaPagamento = 'Pix';
  protected comTraslado = false;

  // Prévia do check-out (recalculada a cada mudança de pagamento/traslado)
  protected previa = signal<PreviaCheckout | null>(null);
  protected previaLoading = signal(false);

  // Correção da forma de pagamento depois do check-out
  protected showPagamentoForm = signal(false);
  protected novaFormaPagamento = 'Pix';
  protected novoComTraslado = false;

  // Edição completa da reserva (modal)
  protected showEditarModal = signal(false);

  protected showCupomEntradaPrint = signal(false);
  protected showCupomSaidaPrint = signal(false);

  private route = inject(ActivatedRoute);
  private reservaService = inject(ReservaService);

  private get reservaId(): number {
    return Number(this.route.snapshot.paramMap.get('id'));
  }

  ngOnInit(): void {
    this.carregarReserva();
  }

  protected carregarReserva(): void {
    this.loading.set(true);
    this.reservaService.obterPorId(this.reservaId).subscribe({
      next: (data) => {
        this.reserva.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.erro.set('Reserva não encontrada');
        this.loading.set(false);
      },
    });
  }

  protected associarPlaca(): void {
    if (!this.placaVeiculo) return;
    this.actionLoading.set(true);
    this.erro.set('');
    this.reservaService
      .associarPlaca(this.reservaId, { placaVeiculo: this.placaVeiculo })
      .subscribe({
        next: (data) => {
          this.reserva.set(data);
          this.showPlacaForm.set(false);
          this.sucesso.set('Placa associada com sucesso');
          this.actionLoading.set(false);
        },
        error: (err) => {
          this.erro.set(err.error?.message || 'Erro ao associar placa');
          this.actionLoading.set(false);
        },
      });
  }

  /** Se o dia de hoje é diferente do dia agendado, pede confirmação antes de gravar o check-in. */
  protected iniciarCheckin(): void {
    const r = this.reserva();
    if (!r) return;

    this.agora = new Date();
    const agendada = new Date(r.dataEntrada);
    const mesmoDia = agendada.toDateString() === this.agora.toDateString();

    if (mesmoDia) {
      this.realizarCheckin();
    } else {
      this.showCheckinConfirm.set(true);
    }
  }

  protected cancelarCheckin(): void {
    this.showCheckinConfirm.set(false);
  }

  protected realizarCheckin(): void {
    this.actionLoading.set(true);
    this.erro.set('');
    this.reservaService.checkin(this.reservaId).subscribe({
      next: (data) => {
        this.reserva.set(data);
        this.sucesso.set('Check-in realizado');
        this.showCheckinConfirm.set(false);
        this.actionLoading.set(false);
      },
      error: (err) => {
        this.erro.set(err.error?.message || 'Erro ao realizar check-in');
        this.showCheckinConfirm.set(false);
        this.actionLoading.set(false);
      },
    });
  }

  protected abrirCheckout(): void {
    this.showCheckoutForm.set(true);
    this.atualizarPrevia();
  }

  protected fecharCheckout(): void {
    this.showCheckoutForm.set(false);
    this.previa.set(null);
  }

  /** Pede ao back-end o cálculo para o pagamento/traslado atuais (descontos e traslado mudam junto). */
  protected atualizarPrevia(): void {
    this.previaLoading.set(true);
    this.erro.set('');
    this.reservaService
      .previaCheckout(this.reservaId, this.formaPagamento, this.comTraslado)
      .subscribe({
        next: (data) => {
          this.previa.set(data);
          this.previaLoading.set(false);
        },
        error: (err) => {
          this.previa.set(null);
          this.erro.set(err.error?.message || 'Erro ao calcular o check-out');
          this.previaLoading.set(false);
        },
      });
  }

  protected abrirCorrecaoPagamento(): void {
    const r = this.reserva();
    if (!r) return;
    this.novaFormaPagamento = r.formaPagamento || 'Pix';
    this.novoComTraslado = !!r.comTraslado;
    this.showPagamentoForm.set(true);
  }

  protected salvarFormaPagamento(): void {
    this.actionLoading.set(true);
    this.erro.set('');
    this.reservaService
      .alterarFormaPagamento(this.reservaId, {
        formaPagamento: this.novaFormaPagamento,
        comTraslado: this.novoComTraslado,
      })
      .subscribe({
        next: (data) => {
          this.reserva.set(data);
          this.showPagamentoForm.set(false);
          this.cupomSaida.set(null);
          this.sucesso.set('Forma de pagamento corrigida e valores recalculados');
          this.actionLoading.set(false);
        },
        error: (err) => {
          this.erro.set(err.error?.message || 'Erro ao corrigir forma de pagamento');
          this.actionLoading.set(false);
        },
      });
  }

  protected abrirEdicao(): void {
    this.erro.set('');
    this.sucesso.set('');
    this.showEditarModal.set(true);
  }

  protected aoSalvarEdicao(reserva: Reserva): void {
    this.reserva.set(reserva);
    this.showEditarModal.set(false);
    // Cupons já gerados mostram dados antigos (placa, vaga, valores): saem da tela até serem gerados de novo
    this.cupomEntrada.set(null);
    this.cupomSaida.set(null);
    this.sucesso.set('Reserva atualizada');
  }

  /** Permanência prevista por extenso, ex.: "1 dia, 19 horas e 58 minutos". */
  protected permanenciaPrevista(): string {
    const r = this.reserva();
    return r ? formatPermanenciaReserva(r.dataEntrada, r.dataSaidaPrevista) : '';
  }

  protected realizarCheckout(): void {
    this.actionLoading.set(true);
    this.erro.set('');
    this.reservaService
      .checkout(this.reservaId, { formaPagamento: this.formaPagamento, comTraslado: this.comTraslado })
      .subscribe({
        next: (data) => {
          this.reserva.set(data);
          this.fecharCheckout();
          this.sucesso.set('Check-out realizado com sucesso');
          this.actionLoading.set(false);
        },
        error: (err) => {
          this.erro.set(err.error?.message || 'Erro ao realizar check-out');
          this.actionLoading.set(false);
        },
      });
  }

  protected cancelarReserva(): void {
    if (!this.showCancelarModal()) {
      this.showCancelarModal.set(true);
      return;
    }
    this.showCancelarModal.set(false);
    this.actionLoading.set(true);
    this.erro.set('');
    this.reservaService.cancelar(this.reservaId).subscribe({
      next: (data) => {
        this.reserva.set(data);
        this.sucesso.set('Reserva cancelada');
        this.actionLoading.set(false);
      },
      error: (err) => {
        this.erro.set(err.error?.message || 'Erro ao cancelar reserva');
        this.actionLoading.set(false);
      },
    });
  }

  protected gerarCupomEntrada(): void {
    this.reservaService.cupomEntrada(this.reservaId).subscribe({
      next: (data) => {
        this.cupomEntrada.set(data);
        scrollToBottom();
      },
      error: (err) => this.erro.set(err.error?.message || 'Erro ao gerar cupom'),
    });
  }

  protected gerarCupomSaida(): void {
    this.reservaService.cupomSaida(this.reservaId).subscribe({
      next: (data) => {
        this.cupomSaida.set(data);
        scrollToBottom();
      },
      error: (err) => this.erro.set(err.error?.message || 'Erro ao gerar cupom'),
    });
  }

  imprimirCupomEntrada() {
    this.showCupomEntradaPrint.set(true);

    setTimeout(() => {
      window.print();
      this.showCupomEntradaPrint.set(false);
    });
  }

  imprimirCupomSaida() {
    this.showCupomSaidaPrint.set(true);

    setTimeout(() => {
      window.print();
      this.showCupomSaidaPrint.set(false);
    });
  }

  protected canAssociarPlaca(): boolean {
    const r = this.reserva();
    return !!r && !r.placaVeiculo && r.status !== 'Cancelada' && r.status !== 'CheckoutRealizado';
  }

  protected canCheckin(): boolean {
    const r = this.reserva();
    return !!r && !!r.placaVeiculo && (r.status === 'Pendente' || r.status === 'Confirmada');
  }

  protected canCheckout(): boolean {
    const r = this.reserva();
    return !!r && r.status === 'CheckinRealizado';
  }

  protected canEditar(): boolean {
    const r = this.reserva();
    return !!r && r.status !== 'Cancelada';
  }

  protected canCancelar(): boolean {
    const r = this.reserva();
    return !!r && r.status !== 'CheckoutRealizado' && r.status !== 'Cancelada';
  }

  protected getStatusClass(status: string): string {
    const map: Record<string, string> = {
      Pendente: 'badge--pendente',
      Confirmada: 'badge--confirmada',
      CheckinRealizado: 'badge--checkin',
      CheckoutRealizado: 'badge--checkout',
      Cancelada: 'badge--cancelada',
    };
    return map[status] || '';
  }

  protected getStatusLabel(status: string): string {
    const map: Record<string, string> = {
      Pendente: 'Pendente',
      Confirmada: 'Confirmada',
      CheckinRealizado: 'Check-in Realizado',
      CheckoutRealizado: 'Check-out Realizado',
      Cancelada: 'Cancelada',
    };
    return map[status] || status;
  }
}
