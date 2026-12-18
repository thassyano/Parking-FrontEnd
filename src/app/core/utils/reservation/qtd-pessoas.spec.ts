import { criarQtdPessoasControl } from './qtd-pessoas';

describe('criarQtdPessoasControl', () => {
  it('é obrigatório', () => {
    expect(criarQtdPessoasControl().hasError('required')).toBeTrue();
  });

  it('aceita inteiros de 1 a 50', () => {
    for (const n of [1, 2, 4, 50]) {
      expect(criarQtdPessoasControl(n).valid).withContext(String(n)).toBeTrue();
    }
  });

  it('rejeita zero, negativos, acima de 50 e decimais', () => {
    for (const n of [0, -1, 51, 1.5]) {
      expect(criarQtdPessoasControl(n).valid).withContext(String(n)).toBeFalse();
    }
  });
});
