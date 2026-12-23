import { CurrencyPipe, DatePipe, ViewportScroller } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { forkJoin, Observable, of } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';
import { CarroEntry } from '../../../core/models/availability/client-flow.model';
import { TipoVaga } from '../../../core/models/enums/tipo-vaga.enum';
import { OrcamentoResponse } from '../../../core/models/reserva/orcamento/orcamento-response.model';
import { PeriodAvailability } from '../../../core/models/availability/period-availability.model';
import { PeriodAvailabilityService } from '../../../core/services/availability/period-availability.service';
import { BloqueioService } from '../../../core/services/bloqueio/bloqueio.service';
import { ClientFlowService } from '../../../core/services/client/client-flow.service';
import { OrcamentoService } from '../../../core/services/orcamento/orcamento.service';
import { ConflitoPorPlaca, ReservaService } from '../../../core/services/reserva/reserva.service';
import { WhatsAppResponse } from '../../../core/models/reserva/whats-app-response.model';
import { formatToISO } from '../../../core/utils/date/format-date-to-ISO';
import { calcularDiariasCobradas, formatDuration } from '../../../core/utils/date/format-duration';
import { AvisoVagaCobertaComponent } from '../../../components/aviso-vaga-coberta/aviso-vaga-coberta.component';
import { VeiculoFieldsComponent } from '../../../components/veiculo-fields/veiculo-fields.component';
import { PlacaInputDirective } from '../../../core/directives/placa-input.directive';
import { WhatsappEnvioComponent } from '../../../components/whatsapp-envio/whatsapp-envio.component';
import { WhatsappPendenteService } from '../../../core/services/client/whatsapp-pendente.service';
import { Patterns } from '../../../core/utils/patterns/form-patterns';
import { criarQtdPessoasControl } from '../../../core/utils/reservation/qtd-pessoas';
import { sanitizePlate } from '../../../core/utils/reservation/reservation-utils';
import { scrollToTop } from '../../../core/utils/viewport/scroll-to-top';

type VeiculoDetalhesForm = FormGroup<{
  marcaVeiculo: FormControl<string>;
  modeloVeiculo: FormControl<string>;
  corVeiculo: FormControl<string>;
  qtdPessoas: FormControl<number | null>;
}>;

@Component({
  selector: 'app-reservations',
  imports: [
    ReactiveFormsModule,
    CurrencyPipe,
    DatePipe,
    VeiculoFieldsComponent,
    WhatsappEnvioComponent,
    AvisoVagaCobertaComponent,
    PlacaInputDirective,
  ],
  templateUrl: './reservations.component.html',
  styleUrl: './reservations.component.css',
})
export class ReservationsComponent implements OnInit {
  private readonly clientFlowService = inject(ClientFlowService);
  private readonly whatsappPendente = inject(WhatsappPendenteService);
  private readonly orcamentoService = inject(OrcamentoService);
  private readonly reservaService = inject(ReservaService);
  private readonly periodService = inject(PeriodAvailabilityService);
  private readonly bloqueioService = inject(BloqueioService);
  private readonly router = inject(Router);
  private readonly scroller = inject(ViewportScroller);

  protected readonly clientFlow = this.clientFlowService.clientReservationData();
  protected readonly TipoVaga = TipoVaga;

  public isLoading = signal(false);
  public isConfirmationVisible = signal(false);
  public isBudgetLoading = signal(false);
  public isAddingVehicle = signal(false);
  public errorMessage = signal('');

  /** Tela final: a reserva já foi gravada e falta o cliente enviar a mensagem pelo WhatsApp. */
  public conclusao = signal<{
    dados: WhatsAppResponse | null;
    reservaIds: number[];
    titulo: string;
    subtitulo: string;
  } | null>(null);

  // Conflito de placa
  public conflitos = signal<ConflitoPorPlaca[]>([]);
  public isConflitoVisible = signal(false);
  public readonly todosConflitosPodemAtualizar = computed(() =>
    this.conflitos().length > 0 && this.conflitos().every((c) => c.podeAtualizar),
  );

  public carros = signal<CarroEntry[]>([]);
  public carroTipoVaga = signal<TipoVaga[]>([]);

  public readonly placasForm = new FormArray<FormControl<string>>([]);

  /** Marca, modelo e cor de cada veículo (obrigatórios). Mesma ordem de `carros`. */
  public readonly detalhesForm = new FormArray<VeiculoDetalhesForm>([]);


  public orcamentos = signal<(OrcamentoResponse | null)[]>([]);

  public readonly totalCartao = computed(() =>
    this.orcamentos().reduce((sum, o) => sum + (o?.valorTotalCartao ?? 0), 0),
  );

  public readonly totalPixDinheiro = computed(() =>
    this.orcamentos().reduce((sum, o) => sum + (o?.valorTotalPixDinheiro ?? 0), 0),
  );

  public readonly totalEconomia = computed(() =>
    this.orcamentos().reduce((sum, o) => sum + (o?.economiaTotal ?? 0), 0),
  );

  public readonly todosOrcamentosCarregados = computed(() =>
    this.orcamentos().every((o) => o !== null),
  );

  public readonly isMultiVehicle = computed(() => this.carros().length > 1);

  protected reservationForm = new FormGroup({
    customerName: new FormControl<string>('', [Validators.required]),
    customerPhone: new FormControl<string>('', [
      Validators.required,
      Validators.maxLength(11),
      Validators.pattern(Patterns.phone),
    ]),
  });

  ngOnInit(): void {
    const flow = this.clientFlow;

    if (!flow.dataEntrada) {
      this.router.navigate(['/cliente']);
      return;
    }

    const carros: CarroEntry[] = flow.carros?.length
      ? flow.carros
      : [
          {
            dataEntrada: flow.dataEntrada,
            horaEntrada: flow.horaEntrada,
            dataSaida: flow.dataSaida,
            horaSaida: flow.horaSaida,
            qtdDias: flow.qtdDias,
            tipoVaga: flow.vagasCobertaDisponiveis > 0 ? 'Coberta' : 'Descoberta',
            placa: '',
            vagasCobertaDisponiveis: flow.vagasCobertaDisponiveis,
            vagasDescobertaDisponiveis: flow.vagasDescobertaDisponiveis,
          },
        ];

    this.carros.set(carros);
    this.carroTipoVaga.set(
      carros.map((c) => (c.vagasCobertaDisponiveis > 0 ? TipoVaga.Coberta : TipoVaga.Descoberta)),
    );

    carros.forEach(() => this.adicionarControlesDoVeiculo());

    this.orcamentos.set(carros.map(() => null));

    this.calcularTodosOrcamentos();
  }

  private adicionarControlesDoVeiculo(): void {
    this.placasForm.push(
      new FormControl<string>('', {
        nonNullable: true,
        validators: [Validators.required, Validators.pattern(Patterns.vehiclePlate)],
      }),
    );
    this.detalhesForm.push(
      new FormGroup({
        marcaVeiculo: new FormControl<string>('', {
          nonNullable: true,
          validators: [Validators.required, Validators.maxLength(50)],
        }),
        modeloVeiculo: new FormControl<string>('', {
          nonNullable: true,
          validators: [Validators.required, Validators.maxLength(50)],
        }),
        corVeiculo: new FormControl<string>('', {
          nonNullable: true,
          validators: [Validators.required, Validators.maxLength(30)],
        }),
        qtdPessoas: criarQtdPessoasControl(),
      }),
    );
  }

  /** Adiciona outro veículo no MESMO período do primeiro; só avisa se não houver vaga. */
  public adicionarVeiculo(): void {
    const primeiro = this.carros()[0];
    if (!primeiro || this.isAddingVehicle()) return;

    const novo: CarroEntry = { ...primeiro, placa: '' };
    this.isAddingVehicle.set(true);
    this.errorMessage.set('');

    this.verificarPeriodoDoVeiculo(novo).subscribe({
      next: (resultado) => {
        this.isAddingVehicle.set(false);
        if (typeof resultado === 'string') {
          this.errorMessage.set(resultado);
          scrollToTop(this.scroller);
          return;
        }

        this.carros.set([...this.carros(), resultado]);
        this.carroTipoVaga.set([...this.carroTipoVaga(), this.tipoPadrao(resultado)]);
        this.orcamentos.set([...this.orcamentos(), null]);
        this.adicionarControlesDoVeiculo();
        this.calcularOrcamentoCarro(this.carros().length - 1);
      },
      error: (err) => {
        this.isAddingVehicle.set(false);
        this.errorMessage.set(err.error?.message ?? 'Erro ao verificar disponibilidade');
        scrollToTop(this.scroller);
      },
    });
  }

  public removerVeiculo(index: number): void {
    if (index === 0) return; // o primeiro veículo vem da tela anterior

    this.carros.set(this.carros().filter((_, i) => i !== index));
    this.carroTipoVaga.set(this.carroTipoVaga().filter((_, i) => i !== index));
    this.orcamentos.set(this.orcamentos().filter((_, i) => i !== index));
    this.placasForm.removeAt(index);
    this.detalhesForm.removeAt(index);
  }

  /**
   * Confere bloqueio de reservas online e vagas para o período do veículo.
   * Devolve o veículo com as vagas atualizadas, ou o texto do aviso quando não pode reservar.
   */
  private verificarPeriodoDoVeiculo(carro: CarroEntry): Observable<CarroEntry | string> {
    const entrada = `${formatToISO(carro.dataEntrada)}T${carro.horaEntrada || '00:00'}`;
    const saida = `${formatToISO(carro.dataSaida)}T${carro.horaSaida || '00:00'}`;

    return this.bloqueioService.verificar(entrada, saida).pipe(
      switchMap((bloqueio) =>
        bloqueio.bloqueado
          ? of(
              bloqueio.mensagem ??
                'Reservas online indisponíveis neste período. Entre em contato com o estacionamento.',
            )
          : this.periodService
              .checkPeriodAvailability(formatToISO(carro.dataEntrada), formatToISO(carro.dataSaida))
              .pipe(map((disp) => this.aplicarVagas(carro, disp, bloqueio.tiposBloqueados ?? []))),
      ),
    );
  }

  private aplicarVagas(
    carro: CarroEntry,
    disp: PeriodAvailability,
    tiposBloqueados: string[] = [],
  ): CarroEntry | string {
    const minimo = (selector: (d: PeriodAvailability['dias'][number]) => number) =>
      disp.dias?.length ? Math.min(...disp.dias.map(selector)) : 0;

    // Tipo com reserva online bloqueada no período some das opções, como se não tivesse vaga
    const coberta = tiposBloqueados.includes(TipoVaga.Coberta) ? 0 : minimo((d) => d.vagasCobertaDisponiveis);
    const descoberta = tiposBloqueados.includes(TipoVaga.Descoberta) ? 0 : minimo((d) => d.vagasDescobertaDisponiveis);

    // Só avisa quando não há vaga nenhuma; quantidades não são mostradas ao cliente.
    if (coberta <= 0 && descoberta <= 0) {
      return 'Não há vagas disponíveis para este período. Tente outras datas ou fale com o estacionamento.';
    }

    const entrada = new Date(`${formatToISO(carro.dataEntrada)}T${carro.horaEntrada || '00:00'}`);
    const saida = new Date(`${formatToISO(carro.dataSaida)}T${carro.horaSaida || '00:00'}`);

    return {
      ...carro,
      qtdDias: calcularDiariasCobradas(entrada, saida),
      vagasCobertaDisponiveis: coberta,
      vagasDescobertaDisponiveis: descoberta,
    };
  }

  private tipoPadrao(carro: CarroEntry): TipoVaga {
    return carro.vagasCobertaDisponiveis > 0 ? TipoVaga.Coberta : TipoVaga.Descoberta;
  }

  private tipoDisponivel(carro: CarroEntry, tipo: TipoVaga): boolean {
    return tipo === TipoVaga.Coberta
      ? carro.vagasCobertaDisponiveis > 0
      : carro.vagasDescobertaDisponiveis > 0;
  }

  public isCoveredAvailable(index: number): boolean {
    return this.carros()[index]?.vagasCobertaDisponiveis > 0;
  }

  public isUncoveredAvailable(index: number): boolean {
    return this.carros()[index]?.vagasDescobertaDisponiveis > 0;
  }

  public calcularTodosOrcamentos(): void {
    this.isBudgetLoading.set(true);

    const requests = this.carros().map((carro, i) =>
      this.orcamentoService.calcular({
        tipoVaga: this.carroTipoVaga()[i],
        dataEntrada: `${formatToISO(carro.dataEntrada)}T${carro.horaEntrada || '00:00'}`,
        dataSaidaPrevista: `${formatToISO(carro.dataSaida)}T${carro.horaSaida || '00:00'}`,
      }),
    );

    forkJoin(requests).subscribe({
      next: (lista) => {
        this.orcamentos.set(lista);
        this.isBudgetLoading.set(false);
      },
      error: (err) => {
        scrollToTop(this.scroller);
        console.log(err);
        this.errorMessage.set(err.error?.message ?? 'Erro ao calcular preços');
        this.isBudgetLoading.set(false);
      },
    });
  }

  public calcularOrcamentoCarro(index: number): void {
    const carro = this.carros()[index];
    this.orcamentoService
      .calcular({
        tipoVaga: this.carroTipoVaga()[index],
        dataEntrada: `${formatToISO(carro.dataEntrada)}T${carro.horaEntrada || '00:00'}`,
        dataSaidaPrevista: `${formatToISO(carro.dataSaida)}T${carro.horaSaida || '00:00'}`,
      })
      .subscribe({
        next: (orc) => {
          const lista = [...this.orcamentos()];
          lista[index] = orc;
          this.orcamentos.set(lista);
        },
        error: (err) => {
          this.errorMessage.set(err.error?.message ?? 'Erro ao calcular preço');
        },
      });
  }

  /** Placa só com letras e números (sem espaço ou caractere especial), em maiúsculas. */
  public updatePlaca(index: number, value: string): void {
    this.placasForm.at(index).setValue(sanitizePlate(value).value);
    this.placasForm.at(index).markAsTouched();
  }

  public placaError(index: number): string {
    const ctrl = this.placasForm.at(index);
    if (!ctrl || !ctrl.invalid || !ctrl.touched) return '';
    if (ctrl.hasError('required')) return 'Placa obrigatória.';
    if (ctrl.hasError('pattern'))
      return 'Placa inválida. Use só letras e números, sem espaço ou traço: ABC1234 ou ABC1D23.';
    return 'Placa inválida.';
  }

  public updateTipoVaga(index: number, value: TipoVaga): void {
    const tipos = [...this.carroTipoVaga()];
    tipos[index] = value;
    this.carroTipoVaga.set(tipos);
    this.calcularOrcamentoCarro(index);
  }

  public openConfirmation(): void {
    if (this.reservationForm.invalid) {
      this.reservationForm.markAllAsTouched();
      this.errorMessage.set('Preencha os campos obrigatórios corretamente.');
      scrollToTop(this.scroller);
      return;
    }

    this.placasForm.markAllAsTouched();

    if (this.placasForm.invalid) {
      this.errorMessage.set('Corrija as placas antes de continuar.');
      scrollToTop(this.scroller);
      return;
    }

    this.detalhesForm.markAllAsTouched();

    if (this.detalhesForm.invalid) {
      this.errorMessage.set('Informe marca, modelo, cor e quantidade de pessoas de cada veículo.');
      scrollToTop(this.scroller);
      return;
    }

    const placasDuplicadas: number[] = [];
    const mapa = new Map<string, number[]>();

    this.placasForm.controls.forEach((ctrl, i) => {
      const normalizada = ctrl.value.toUpperCase();
      if (!mapa.has(normalizada)) mapa.set(normalizada, []);
      mapa.get(normalizada)!.push(i + 1);
    });

    mapa.forEach((indices) => {
      if (indices.length > 1) placasDuplicadas.push(...indices);
    });

    if (placasDuplicadas.length) {
      this.errorMessage.set(
        `Placas duplicadas no(s) veículo(s): ${[...new Set(placasDuplicadas)].join(', ')}`,
      );
      scrollToTop(this.scroller);
      return;
    }

    this.errorMessage.set('');
    this.verificarConflitosEProsseguir();
  }

  private verificarConflitosEProsseguir(): void {
    const carros = this.carros();
    const checks = carros.map((carro, i) => {
      const placa = this.placasForm.at(i).value;
      if (!placa) return null;
      const dataEntrada = `${formatToISO(carro.dataEntrada)}T${carro.horaEntrada || '00:00'}`;
      const dataSaida = `${formatToISO(carro.dataSaida)}T${carro.horaSaida || '00:00'}`;
      return this.reservaService.verificarConflito(placa, dataEntrada, dataSaida);
    });

    const validos = checks.filter((c): c is NonNullable<typeof c> => c !== null);
    if (!validos.length) {
      this.isConfirmationVisible.set(true);
      return;
    }

    this.isLoading.set(true);
    forkJoin(validos).subscribe({
      next: (resultados) => {
        this.isLoading.set(false);
        const encontrados = resultados.filter((r): r is ConflitoPorPlaca => r !== null);
        if (encontrados.length) {
          this.conflitos.set(encontrados);
          this.isConflitoVisible.set(true);
        } else {
          this.isConfirmationVisible.set(true);
        }
      },
      error: () => {
        this.isLoading.set(false);
        this.isConfirmationVisible.set(true);
      },
    });
  }

  public rejeitarConflito(): void {
    this.isConflitoVisible.set(false);
    this.conflitos.set([]);
  }

  public confirmarAtualizacaoConflito(): void {
    this.isConflitoVisible.set(false);
    const carros = this.carros();
    const telefoneCliente = this.reservationForm.get('customerPhone')!.value ?? '';

    const atualizacoes = this.conflitos().map((conflito) => {
      const index = carros.findIndex(
        (c, i) =>
          this.placasForm.at(i).value.toUpperCase() === conflito.placaVeiculo.toUpperCase(),
      );
      if (index === -1) return null;
      const carro = carros[index];
      const placa = this.placasForm.at(index).value.toUpperCase();
      const dataEntrada = `${formatToISO(carro.dataEntrada)}T${carro.horaEntrada || '00:00'}`;
      const dataSaida = `${formatToISO(carro.dataSaida)}T${carro.horaSaida || '00:00'}`;
      return this.reservaService.atualizarCliente(conflito.id, {
        dataEntrada,
        tipoVaga: this.carroTipoVaga()[index],
        dataSaidaPrevista: dataSaida,
        placaVeiculo: placa,
        telefoneCliente,
      });
    }).filter((a): a is NonNullable<typeof a> => a !== null);

    if (!atualizacoes.length) return;

    this.isLoading.set(true);
    const idsAtualizados = this.conflitos().map((c) => c.id);

    forkJoin(atualizacoes).subscribe({
      next: () => {
        const placasComConflito = new Set(
          this.conflitos().map((c) => c.placaVeiculo.toUpperCase()),
        );
        this.conflitos.set([]);

        const whatsapp$ =
          idsAtualizados.length === 1
            ? this.reservaService.whatsappAlteracao(idsAtualizados[0])
            : this.reservaService.whatsappAlteracaoLote(idsAtualizados);

        this.redirecionarWhatsApp(whatsapp$, (wp) =>
          this.criarReservasSemConflito(placasComConflito, wp, idsAtualizados),
        );
      },
      error: (err) => {
        this.isLoading.set(false);
        this.errorMessage.set(err.error?.message ?? 'Erro ao atualizar reserva existente');
        scrollToTop(this.scroller);
      },
    });
  }

  private redirecionarWhatsApp(
    whatsapp$: Observable<WhatsAppResponse>,
    depois: (wp: WhatsAppResponse | null) => void,
  ): void {
    whatsapp$.subscribe({
      next: (wp) => {
        this.tentarAbrirWhatsApp(wp);
        this.isLoading.set(false);
        depois(wp);
      },
      error: () => {
        this.isLoading.set(false);
        depois(null);
      },
    });
  }

  private criarReservasSemConflito(
    placasComConflito: Set<string>,
    wp: WhatsAppResponse | null,
    idsAtualizados: number[],
  ): void {
    const carrosSemConflito = this.carros().filter(
      (_, i) => !placasComConflito.has(this.placasForm.at(i).value.toUpperCase()),
    );
    if (!carrosSemConflito.length) {
      this.exibirConclusao(wp, idsAtualizados, 'alteracao');
      return;
    }

    // Ainda há veículos novos a reservar: o aviso da alteração fica guardado até o cliente confirmar o envio.
    if (wp) this.whatsappPendente.registrar({ dados: wp, reservaIds: idsAtualizados, tipo: 'alteracao' });
    this.isConfirmationVisible.set(true);
  }

  /**
   * Abre o WhatsApp assim que possível. Isso acontece depois de uma chamada à API, então vários navegadores
   * (principalmente no celular) bloqueiam a janela: por isso a tela final sempre traz o botão de envio.
   */
  private tentarAbrirWhatsApp(wp: WhatsAppResponse): void {
    window.open(wp.url, '_blank');
  }

  /** Mostra a tela final com o botão de envio e guarda o aviso até o cliente confirmar que enviou. */
  private exibirConclusao(
    wp: WhatsAppResponse | null,
    reservaIds: number[],
    tipo: 'reserva' | 'alteracao',
  ): void {
    if (wp) this.whatsappPendente.registrar({ dados: wp, reservaIds, tipo });
    this.clientFlowService.resetClienteFlow();
    this.isLoading.set(false);

    const alteracao = tipo === 'alteracao';
    this.conclusao.set({
      dados: wp,
      reservaIds,
      titulo: alteracao
        ? 'Reserva atualizada!'
        : reservaIds.length > 1
          ? 'Reservas registradas!'
          : 'Reserva registrada!',
      subtitulo: alteracao
        ? 'Falta só um passo: avise o estacionamento da alteração enviando a mensagem.'
        : 'Falta só um passo: envie a mensagem para o estacionamento.',
    });
    scrollToTop(this.scroller);
  }

  /** O cliente confirmou o envio (ou não precisa enviar): encerra o aviso e volta ao início. */
  public concluirEnvio(): void {
    this.whatsappPendente.limpar();
    this.conclusao.set(null);
    this.router.navigate(['/']);
  }

  public closeConfirmation(): void {
    this.isConfirmationVisible.set(false);
  }

  public confirm(): void {
    if (this.reservationForm.invalid) return;

    const { customerName, customerPhone } = this.reservationForm.value;
    const carros = this.carros();

    this.isConfirmationVisible.set(false);
    this.isLoading.set(true);
    this.errorMessage.set('');
    this.clientFlowService.save();

    if (carros.length === 1) {
      const carro = carros[0];
      this.reservaService
        .criarOnline({
          nomeCliente: customerName!,
          telefoneCliente: customerPhone!,
          placaVeiculo: this.placasForm.at(0).value || undefined,
          ...this.detalhesDoVeiculo(0),
          tipoVaga: this.carroTipoVaga()[0],
          dataEntrada: `${formatToISO(carro.dataEntrada)}T${carro.horaEntrada || '00:00'}`,
          dataSaidaPrevista: `${formatToISO(carro.dataSaida)}T${carro.horaSaida || '00:00'}`,
          qtdDias: carro.qtdDias,
        })
        .subscribe({
          next: (reserva) =>
            this.finalizarComWhatsApp([reserva.id], this.reservaService.whatsapp(reserva.id)),
          error: (err) => {
            scrollToTop(this.scroller);
            this.errorMessage.set(err.error?.message ?? 'Erro ao criar reserva');
            this.isLoading.set(false);
          },
        });
    } else {
      this.reservaService
        .criarOnlineLote({
          nomeCliente: customerName!,
          telefoneCliente: customerPhone!,
          carros: carros.map((carro, i) => ({
            placaVeiculo: this.placasForm.at(i).value || undefined,
            ...this.detalhesDoVeiculo(i),
            tipoVaga: this.carroTipoVaga()[i],
            dataEntrada: `${formatToISO(carro.dataEntrada)}T${carro.horaEntrada || '00:00'}`,
            dataSaidaPrevista: `${formatToISO(carro.dataSaida)}T${carro.horaSaida || '00:00'}`,
            qtdDias: carro.qtdDias,
          })),
        })
        .subscribe({
          next: (resultado) => {
            const ids = resultado.reservas.map((r) => r.id);
            this.finalizarComWhatsApp(ids, this.reservaService.whatsappLote(ids));
          },
          error: (err) => {
            scrollToTop(this.scroller);
            this.errorMessage.set(err.error?.message ?? 'Erro ao criar reservas');
            this.isLoading.set(false);
          },
        });
    }
  }

  /** Reserva já gravada: busca a mensagem de WhatsApp e leva o cliente à tela de envio. */
  private finalizarComWhatsApp(ids: number[], whatsapp$: Observable<WhatsAppResponse>): void {
    whatsapp$.subscribe({
      next: (wp) => {
        this.tentarAbrirWhatsApp(wp);
        this.exibirConclusao(wp, ids, 'reserva');
      },
      error: () => this.exibirConclusao(null, ids, 'reserva'),
    });
  }

  private detalhesDoVeiculo(index: number): {
    marcaVeiculo: string;
    modeloVeiculo: string;
    corVeiculo: string;
    qtdPessoas: number;
  } {
    const { marcaVeiculo, modeloVeiculo, corVeiculo, qtdPessoas } =
      this.detalhesForm.at(index).getRawValue();
    return {
      marcaVeiculo: marcaVeiculo.trim(),
      modeloVeiculo: modeloVeiculo.trim(),
      corVeiculo: corVeiculo.trim(),
      qtdPessoas: qtdPessoas ?? 1,
    };
  }

  /** Vaga coberta escolhida para o veículo: mostra o aviso de disponibilidade na chegada. */
  public isCoberta(index: number): boolean {
    return this.carroTipoVaga()[index] === TipoVaga.Coberta;
  }

  /** Algum veículo da reserva está em vaga coberta? */
  public temVagaCoberta(): boolean {
    return this.carroTipoVaga().some((tipo) => tipo === TipoVaga.Coberta);
  }

  public formatDateTime(date: string, time: string): string {
    if (!date) return '';
    const [year, month, day] = date.includes('-') ? date.split('-') : date.split('/').reverse();
    return time ? `${day}/${month}/${year} ${time}` : `${day}/${month}/${year}`;
  }

  /** Permanência por extenso (dias, horas e minutos) calculada a partir da entrada e saída do veículo. */
  public formatPermanencia(carro: CarroEntry): string {
    const entrada = new Date(`${formatToISO(carro.dataEntrada)}T${carro.horaEntrada || '00:00'}`);
    const saida = new Date(`${formatToISO(carro.dataSaida)}T${carro.horaSaida || '00:00'}`);
    return formatDuration(entrada, saida);
  }

  public fieldError(campo: string): string {
    const ctrl = this.reservationForm.get(campo);
    if (!ctrl || !ctrl.invalid || !ctrl.touched) return '';

    if (ctrl.hasError('required')) return 'Campo obrigatório.';

    if (ctrl.hasError('maxlength')) {
      const max = ctrl.getError('maxlength').requiredLength;
      return `Máximo de ${max} caracteres.`;
    }

    if (ctrl.hasError('pattern')) {
      if (campo === 'customerPhone') return 'Informe um telefone válido com DDD (ex: 31912345678).';
    }

    return 'Campo inválido.';
  }
}
