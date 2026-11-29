import { describe, it, expect } from 'vitest';
import { resolveApiUrl } from './config';

const location = { protocol: 'http:', hostname: '192.168.1.20' };

describe('resolveApiUrl', () => {
  it('usa VITE_API_URL cuando está definida', () => {
    expect(resolveApiUrl('https://api.quickmarket.com', location)).toBe('https://api.quickmarket.com');
  });

  it('quita las barras finales', () => {
    expect(resolveApiUrl('http://localhost:3000///', location)).toBe('http://localhost:3000');
  });

  it('usa el host actual en el puerto 3000 si no hay variable', () => {
    expect(resolveApiUrl(undefined, location)).toBe('http://192.168.1.20:3000');
    expect(resolveApiUrl('   ', location)).toBe('http://192.168.1.20:3000');
  });
});
