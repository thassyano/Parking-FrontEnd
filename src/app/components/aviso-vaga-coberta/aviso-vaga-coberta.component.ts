import { Component } from '@angular/core';

/** Aviso exibido onde o cliente escolhe vaga coberta: ela depende de disponibilidade na chegada. */
@Component({
  selector: 'app-aviso-vaga-coberta',
  template: `
    <p class="aviso_vaga_coberta" role="note">
      <strong>Atenção:</strong> as vagas cobertas estão sujeitas à disponibilidade no momento da
      chegada.
    </p>
  `,
  styles: `
    .aviso_vaga_coberta {
      margin: 0;
      padding: 10px 12px;
      border-radius: 10px;
      border: 1px solid #f0c36d;
      background: #fff8e6;
      color: #6b4a00;
      font-size: 0.85rem;
      line-height: 1.4;
    }
  `,
})
export class AvisoVagaCobertaComponent {}
