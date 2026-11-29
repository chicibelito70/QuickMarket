import { describe, it, expect } from 'vitest';
import { sanitizeSearchTerm } from './search';

describe('sanitizeSearchTerm', () => {
  it('deja intacto el texto normal, incluidos puntos y acentos', () => {
    expect(sanitizeSearchTerm('Leche 1.5L Pequeña')).toBe('Leche 1.5L Pequeña');
  });

  it('quita comas, paréntesis, comodines, comillas y barra invertida', () => {
    expect(sanitizeSearchTerm('a,b(c)d%e*f"g\\h')).toBe('a b c d e f g h');
  });

  it('recorta y compacta los espacios', () => {
    expect(sanitizeSearchTerm('   pan ,  ( blanco )  ')).toBe('pan blanco');
  });

  it('devuelve vacío si solo hay caracteres especiales', () => {
    expect(sanitizeSearchTerm(',()%*')).toBe('');
  });
});
