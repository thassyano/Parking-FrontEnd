import { juntarDataHora, paraDataLocalISO } from './local-date';

describe('local-date', () => {
  it('formata a data local sem virar o dia por causa do UTC', () => {
    expect(paraDataLocalISO(new Date(2026, 11, 17, 23, 30))).toBe('2026-12-17');
    expect(paraDataLocalISO(new Date(2026, 0, 5, 0, 5))).toBe('2026-01-05');
  });

  it('junta data e hora no formato da API', () => {
    expect(juntarDataHora('2026-12-17', '19:00')).toBe('2026-12-17T19:00:00');
    expect(juntarDataHora('2026-12-17', '19:00', true)).toBe('2026-12-17T19:00:59');
    expect(juntarDataHora('2026-12-17', '')).toBe('2026-12-17T00:00:00');
  });
});
