import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from '../../../core/environment';
import { RegisterComponent } from './register.component';

describe('RegisterComponent (fechamento de caixa)', () => {
  let component: RegisterComponent;
  let fixture: ComponentFixture<RegisterComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RegisterComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();

    fixture = TestBed.createComponent(RegisterComponent);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('tem os campos de horário de início e de fechamento do turno', () => {
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('#horaInicio')).toBeTruthy();
    expect(el.querySelector('#horaFim')).toBeTruthy();
  });

  it('envia data e hora do turno ao consultar', () => {
    component.filtroForm.setValue({
      dataInicio: '2026-12-17',
      horaInicio: '07:00',
      dataFim: '2026-12-17',
      horaFim: '19:00',
    });

    (component as any).consultar();

    const req = http.expectOne(`${environment.apiUrl}/caixa/fechamento`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      dataInicio: '2026-12-17T07:00:00',
      dataFim: '2026-12-17T19:00:59',
    });
    req.flush({});
  });

  it('não consulta quando o fim do turno é antes do início', () => {
    component.filtroForm.setValue({
      dataInicio: '2026-12-17',
      horaInicio: '19:00',
      dataFim: '2026-12-17',
      horaFim: '07:00',
    });

    (component as any).consultar();

    http.expectNone(`${environment.apiUrl}/caixa/fechamento`);
    expect((component as any).erro()).toContain('depois do início');
  });
});
