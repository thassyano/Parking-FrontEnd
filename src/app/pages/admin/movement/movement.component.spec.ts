import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../core/environment';
import { Movimentacao, MovimentacaoItem } from '../../../core/models/movimentacao/movimentacao.model';
import { MovementComponent } from './movement.component';

const item = (id: number, pessoas: number): MovimentacaoItem => ({
  reservaId: id,
  nomeCliente: `Cliente ${id}`,
  telefoneCliente: '31912345678',
  placaVeiculo: 'ABC1D23',
  marcaVeiculo: 'Fiat',
  modeloVeiculo: 'Argo',
  corVeiculo: 'Prata',
  qtdPessoas: pessoas,
  tipoVaga: 'Coberta',
  dataEntrada: '2026-12-17T08:00:00',
  dataSaidaPrevista: '2026-12-20T10:30:00',
  status: 'Confirmada',
});

describe('MovementComponent (movimentação)', () => {
  let component: MovementComponent;
  let fixture: ComponentFixture<MovementComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MovementComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(MovementComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('consulta o dia de hoje ao abrir', () => {
    fixture.detectChanges();

    const req = http.expectOne((r) => r.url === `${environment.apiUrl}/movimentacao`);
    const hoje = new Date();
    const dia = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('inicio')).toBe(`${dia}T00:00:00`);
    expect(req.request.params.get('fim')).toBe(`${dia}T23:59:59`);
    req.flush({ entradas: [], saidas: [] } as Partial<Movimentacao>);
  });

  it('mostra entradas, saídas e o total de pessoas que voltam', () => {
    fixture.detectChanges();
    const resposta: Movimentacao = {
      inicio: '2026-12-17T00:00:00',
      fim: '2026-12-17T23:59:59',
      totalEntradas: 1,
      totalSaidas: 2,
      totalPessoasEntradas: 3,
      totalPessoasSaidas: 7,
      entradas: [item(1, 3)],
      saidas: [item(2, 4), item(3, 3)],
    };
    http.expectOne((r) => r.url === `${environment.apiUrl}/movimentacao`).flush(resposta);
    fixture.detectChanges();

    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Saídas previstas');
    expect(texto).toContain('Entradas previstas');
    expect(texto).toContain('Pessoas nas saídas');
    expect(texto).toContain('Cliente 2');
    expect(texto).toContain('Cliente 3');
    const stats = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.stat-value')).map(
      (e) => e.textContent?.trim(),
    );
    expect(stats).toEqual(['1', '3', '2', '7']);
  });

  it('exporta o Excel com o período escolhido (data e hora)', () => {
    fixture.detectChanges();
    http.expectOne((r) => r.url === `${environment.apiUrl}/movimentacao`).flush({ entradas: [], saidas: [] });

    (component as any).filtroForm.setValue({
      dataInicio: '2026-11-19',
      horaInicio: '22:30',
      dataFim: '2026-11-22',
      horaFim: '23:59',
    });
    (component as any).exportarExcel();

    const req = http.expectOne((r) => r.url === `${environment.apiUrl}/movimentacao/exportar-excel`);
    expect(req.request.params.get('inicio')).toBe('2026-11-19T22:30:00');
    expect(req.request.params.get('fim')).toBe('2026-11-22T23:59:59');
    expect(req.request.responseType).toBe('blob');
    req.flush(new Blob());
  });

  it('não consulta com fim antes do início', () => {
    fixture.detectChanges();
    http.expectOne((r) => r.url === `${environment.apiUrl}/movimentacao`).flush({ entradas: [], saidas: [] });

    (component as any).filtroForm.setValue({
      dataInicio: '2026-11-22',
      horaInicio: '10:00',
      dataFim: '2026-11-19',
      horaFim: '10:00',
    });
    (component as any).consultar();

    http.expectNone((r) => r.url === `${environment.apiUrl}/movimentacao`);
    expect((component as any).erro()).toContain('depois do início');
  });
});
