import test from 'node:test';
import assert from 'node:assert/strict';
import { calcular, vigente, leerEntero } from '../shared/precios.js';

const P = [
  { id: 1, precio: 20000, categoria_id: 1 },
  { id: 2, precio: 10000, categoria_id: 1 },
  { id: 3, precio: 5000, categoria_id: 2 },
  { id: 4, precio: 0, categoria_id: 2 },
];
const promo = (x) => ({ nombre: x.tipo, alcance: 'todos', producto_ids: [], ...x });
const total = (items, promos = [], c) => calcular(items.map(([id, cantidad]) => ({ id, cantidad })), P, promos, c).total;

test('sin promos', () => assert.equal(total([[1, 2], [3, 1]]), 45000));
test('porcentaje por categoría no toca otras', () => assert.equal(total([[1, 1], [3, 1]], [promo({ tipo: 'porcentaje', valor: 20, alcance: 'categoria', categoria_id: 1 })]), 21000));
test('descuentos no se acumulan, gana el mejor', () => assert.equal(total([[1, 1]], [promo({ tipo: 'porcentaje', valor: 10 }), promo({ tipo: 'precio', valor: 15000, alcance: 'productos', producto_ids: [1] })]), 15000));
test('2x1 regala la más barata', () => assert.equal(total([[1, 1], [2, 1]], [promo({ tipo: 'nxm', lleva: 2, paga: 1 })]), 20000));
test('2x1 con impar', () => assert.equal(total([[2, 3]], [promo({ tipo: 'nxm', lleva: 2, paga: 1 })]), 20000));
test('3x2 no se aplica si conviene el descuento', () => assert.equal(total([[2, 3]], [promo({ tipo: 'nxm', lleva: 3, paga: 2 }), promo({ tipo: 'porcentaje', valor: 50 })]), 15000));
test('combo y sobrante', () => assert.equal(total([[1, 2], [3, 1]], [promo({ tipo: 'combo', valor: 22000, producto_ids: [1, 3] })]), 42000));
test('combo incompleto', () => assert.equal(total([[1, 1]], [promo({ tipo: 'combo', valor: 22000, producto_ids: [1, 3] })]), 20000));
test('cupón sobre lo ya rebajado', () => assert.equal(total([[1, 1]], [promo({ tipo: 'porcentaje', valor: 50 })], { tipo: 'porcentaje', valor: 10 }), 9000));
test('cupón fijo no deja negativo', () => assert.equal(total([[3, 1]], [], { tipo: 'fijo', valor: 9000 }), 0));
test('cupón bajo el mínimo', () => assert.equal(total([[3, 1]], [], { tipo: 'fijo', valor: 1000, minimo: 6000 }), 5000));
test('precio a confirmar', () => assert.equal(calcular([{ id: 4, cantidad: 2 }], P, []).aConfirmar, 2));
test('vigencia incluye ambos extremos', () => {
  const p = { activa: 1, desde: '2026-12-01', hasta: '2026-12-03' };
  assert.deepEqual(['2026-11-30', '2026-12-01', '2026-12-03', '2026-12-04'].map((h) => vigente(p, h)), [false, true, true, false]);
});
test('importes con y sin punto de miles', () => {
  for (const v of ['25000', '25.000', '$25.000', '$ 25.000', 25000]) assert.equal(leerEntero(v), 25000);
  assert.equal(leerEntero('1.250.000'), 1250000);
  assert.equal(leerEntero(''), 0);
  for (const v of ['25,50', '25.00', '25.0000', '-5', 'abc', '1e5', 25.5]) assert.equal(leerEntero(v), null);
});
