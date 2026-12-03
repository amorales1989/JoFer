import { useEffect, useState } from 'react';

const CLAVE = 'jofer_carrito_v1';
const leer = () => {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE));
    return Array.isArray(v) ? v : [];
  } catch { return []; }
};

// Cada línea es un producto + talle
export function useCarrito() {
  const [lineas, setLineas] = useState(leer);
  useEffect(() => {
    try { localStorage.setItem(CLAVE, JSON.stringify(lineas)); } catch {}
  }, [lineas]);

  const cambiar = (id, talle, delta) =>
    setLineas((ls) => {
      const i = ls.findIndex((l) => l.id === id && l.talle === talle);
      if (i < 0) return delta > 0 ? [...ls, { id, talle, cantidad: delta }] : ls;
      const cantidad = Math.min(99, ls[i].cantidad + delta);
      return cantidad > 0 ? ls.map((l, j) => (j === i ? { ...l, cantidad } : l)) : ls.filter((_, j) => j !== i);
    });

  return { lineas, cambiar, vaciar: () => setLineas([]) };
}
