import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environment';
import { Movimentacao, MovimentacaoFiltro } from '../../models/movimentacao/movimentacao.model';

@Injectable({
  providedIn: 'root',
})
export class MovimentacaoService {
  private readonly url = `${environment.apiUrl}/movimentacao`;
  private readonly http = inject(HttpClient);

  /** Entradas e saídas previstas entre dois momentos (data e hora). */
  obter(filtro: MovimentacaoFiltro): Observable<Movimentacao> {
    return this.http.get<Movimentacao>(this.url, { params: this.params(filtro) });
  }

  exportarExcel(filtro: MovimentacaoFiltro): Observable<Blob> {
    return this.http.get(`${this.url}/exportar-excel`, {
      params: this.params(filtro),
      responseType: 'blob',
    });
  }

  private params(filtro: MovimentacaoFiltro): HttpParams {
    return new HttpParams().set('inicio', filtro.inicio).set('fim', filtro.fim);
  }
}
