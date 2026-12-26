import { round2 } from './stock'

const hoyISO = () => new Date().toISOString().slice(0, 10)

// Fecha del PRECIO de un insumo ('YYYY-MM-DD', o '' si no se sabe). No es lo
// mismo que `fechaActualizacion`, que se renueva con cualquier edición (nombre,
// stock...). Es la más nueva entre:
//  - cuándo se cargó ese precio (`fechaPrecio`; los insumos de antes de que
//    existiera ese campo usan `fechaActualizacion`), y
//  - la última compra hecha a ese MISMO precio: si lo volviste a pagar igual,
//    el precio sigue vigente a esa fecha aunque no haya cambiado.
export function fechaDelPrecio(insumo, compras = []) {
  if (!insumo) return ''
  let fecha = insumo.fechaPrecio || insumo.fechaActualizacion || ''
  const precio = round2(insumo.precioPorUnidad)
  for (const c of compras) {
    if (!c.fecha || c.fecha <= fecha) continue
    const mismoPrecio = (c.items || []).some(
      (it) =>
        it.insumoId === insumo.id && it.total > 0 && it.cantidad > 0 && round2(it.total / it.cantidad) === precio,
    )
    if (mismoPrecio) fecha = c.fecha
  }
  return fecha
}

// Aplica una edición del form (InsumoEditSheet) a un insumo. `original` es el
// insumo como estaba al abrir el form.
//  - Fecha del precio: la que manda el form si se cargó un precio; si no, se
//    conserva la que tenía (ej. cambió solo el stock).
//  - Fuente: pasa a "A mano" solo si el precio cambió.
// OJO: nunca escribir claves en undefined (Firestore rechaza el doc entero).
export function editarInsumo(insumo, data, original) {
  const next = { ...insumo, ...data, fechaActualizacion: hoyISO(), updatedAt: Date.now() }
  const fechaPrecio = data.fechaPrecio || insumo.fechaPrecio || insumo.fechaActualizacion
  if (fechaPrecio) next.fechaPrecio = fechaPrecio
  if (data.precioPorUnidad !== original.precioPorUnidad) next.fuentePrecio = 'A mano'
  return next
}
