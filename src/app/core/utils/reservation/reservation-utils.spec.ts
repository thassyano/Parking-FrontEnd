import { Patterns } from '../patterns/form-patterns';
import { sanitizePlate } from './reservation-utils';

describe('sanitizePlate', () => {
  it('remove espaço, hífen e caracteres especiais (começo, meio e fim)', () => {
    expect(sanitizePlate(' abc 1d-23 ').value).toBe('ABC1D23');
    expect(sanitizePlate('ABC-1234').value).toBe('ABC1234');
    expect(sanitizePlate('#AB*C1@234!').value).toBe('ABC1234');
  });

  it('coloca em maiúsculas e limita a 7 caracteres', () => {
    expect(sanitizePlate('abc1d23').value).toBe('ABC1D23');
    expect(sanitizePlate('ABC1D23999').value).toBe('ABC1D23');
  });

  it('indica quando algo foi removido', () => {
    expect(sanitizePlate('ABC 1234').hadInvalidChars).toBeTrue();
    expect(sanitizePlate('abc1234').hadInvalidChars).toBeFalse();
  });
});

describe('Patterns.vehiclePlate', () => {
  it('aceita placa antiga e Mercosul', () => {
    expect(Patterns.vehiclePlate.test('ABC1234')).toBeTrue();
    expect(Patterns.vehiclePlate.test('abc1d23')).toBeTrue();
  });

  it('rejeita hífen, espaço e caracteres especiais', () => {
    for (const placa of ['ABC-1234', 'ABC 1234', ' ABC1234', 'ABC1234 ', 'ABC1#23', 'ABC12345', 'AB1234']) {
      expect(Patterns.vehiclePlate.test(placa)).withContext(placa).toBeFalse();
    }
  });
});
