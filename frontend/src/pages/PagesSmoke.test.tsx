import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Dashboard from './Dashboard';
import Billing from './Billing';
import Cash from './Cash';
import Inventory from './Inventory';
import Purchases from './Purchases';
import Employees from './Employees';
import Reports from './Reports';

vi.mock('../store/useAuthStore', () => ({
  useAuthStore: (selector?: (s: { user: { id: string }; role: string }) => unknown) => {
    const state = { user: { id: 'u1' }, role: 'admin' };
    return selector ? selector(state) : state;
  },
}));

vi.mock('../services/products', () => ({
  listProducts: vi.fn().mockResolvedValue([]),
  searchProducts: vi.fn().mockResolvedValue([]),
}));

vi.mock('../services/categories', () => ({
  listCategories: vi.fn().mockResolvedValue([]),
}));

vi.mock('../services/sales', () => ({
  listSales: vi.fn().mockResolvedValue([]),
  listSalesWithDetails: vi.fn().mockResolvedValue([]),
  createSale: vi.fn(),
}));

vi.mock('../services/cash', () => ({
  getCashStatus: vi.fn().mockResolvedValue({ is_open: false, current_balance: 0, movements: [] }),
  sumMovements: vi.fn().mockReturnValue(0),
}));

vi.mock('../services/purchases', () => ({
  listPurchases: vi.fn().mockResolvedValue([]),
}));

vi.mock('../services/employees', () => ({
  listEmployees: vi.fn().mockResolvedValue([]),
}));

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  AreaChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Area: () => <div />,
  XAxis: () => <div />,
  YAxis: () => <div />,
  CartesianGrid: () => <div />,
  Tooltip: () => <div />,
}));

describe('Pages smoke tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renderiza Dashboard sin errores', () => {
    const { container } = render(<MemoryRouter><Dashboard /></MemoryRouter>);
    expect(container).toBeTruthy();
  });

  it('renderiza Billing sin errores', () => {
    const { container } = render(<MemoryRouter><Billing /></MemoryRouter>);
    expect(container).toBeTruthy();
  });

  it('renderiza Cash sin errores', () => {
    const { container } = render(<MemoryRouter><Cash /></MemoryRouter>);
    expect(container).toBeTruthy();
  });

  it('renderiza Inventory sin errores', () => {
    const { container } = render(<MemoryRouter><Inventory /></MemoryRouter>);
    expect(container).toBeTruthy();
  });

  it('renderiza Purchases sin errores', () => {
    const { container } = render(<MemoryRouter><Purchases /></MemoryRouter>);
    expect(container).toBeTruthy();
  });

  it('renderiza Employees sin errores', () => {
    const { container } = render(<MemoryRouter><Employees /></MemoryRouter>);
    expect(container).toBeTruthy();
  });

  it('renderiza Reports sin errores', () => {
    const { container } = render(<MemoryRouter><Reports /></MemoryRouter>);
    expect(container).toBeTruthy();
  });
});
