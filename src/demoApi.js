// Versión estática (sin servidor): solo lectura, sale de public/demo/sitio.json. No tiene panel ni cupones.
import { calcular } from '../shared/precios.js';

let datos = null;
const leer = () => (datos ||= fetch('/demo/sitio.json').then((r) => r.json()));

export const demoApi = {
  sitio: leer,
  pedido: async ({ items, cupon }) => {
    if (cupon) throw new Error('Los cupones no están disponibles por ahora');
    const s = await leer();
    return calcular(items, s.productos, s.promos);
  },
};
