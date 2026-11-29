import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { CartList } from './CartList';
import type { CartItem } from '../../store/useBillingStore';

const items: CartItem[] = [
  { id: 'p1', name: 'Leche', price: 1.5, stock: 3, sku: '750100', quantity: 2 },
  { id: 'p2', name: 'Pan', price: 2.1, stock: 1, sku: '750200', quantity: 1, barcode: '7501234' },
];

describe('CartList', () => {
  it('muestra el mensaje de carrito vacío', () => {
    render(<CartList items={[]} onChangeQuantity={vi.fn()} onRemove={vi.fn()} />);
    expect(screen.getByText('El carrito está vacío')).toBeInTheDocument();
    expect(screen.getByText('0 items')).toBeInTheDocument();
  });

  it('muestra cada producto con cantidad, precio unitario y total de línea', () => {
    render(<CartList items={items} onChangeQuantity={vi.fn()} onRemove={vi.fn()} />);

    const rows = screen.getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    const leche = within(rows[0]);
    expect(leche.getByText('Leche')).toBeInTheDocument();
    expect(leche.getByText('2')).toBeInTheDocument();
    expect(leche.getByText('$3.00')).toBeInTheDocument();
    expect(leche.getByText('$1.50 c/u')).toBeInTheDocument();
    expect(within(rows[1]).getByText('7501234')).toBeInTheDocument();
    expect(screen.getByText('2 items')).toBeInTheDocument();
  });

  it('llama a onChangeQuantity con la cantidad nueva', () => {
    const onChangeQuantity = vi.fn();
    render(<CartList items={items} onChangeQuantity={onChangeQuantity} onRemove={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'Agregar una unidad de Leche' }));
    fireEvent.click(screen.getByRole('button', { name: 'Quitar una unidad de Leche' }));

    expect(onChangeQuantity).toHaveBeenNthCalledWith(1, 'p1', 3);
    expect(onChangeQuantity).toHaveBeenNthCalledWith(2, 'p1', 1);
  });

  it('llama a onRemove con el id del producto', () => {
    const onRemove = vi.fn();
    render(<CartList items={items} onChangeQuantity={vi.fn()} onRemove={onRemove} />);

    fireEvent.click(screen.getByRole('button', { name: 'Eliminar Pan' }));

    expect(onRemove).toHaveBeenCalledWith('p2');
  });
});
