import { useEffect, useState } from 'react'
import BottomSheet from './BottomSheet'
import { fechaDelPrecio } from '../utils/insumos'

const UNIDADES = ['kg', 'g', 'l', 'ml', 'u', 'cdas', 'cdtas', 'taza', 'atado']
const formatDate = (iso) => iso.split('-').reverse().join('/')
const EMPTY = { nombre: '', unidad: 'kg', precioPorUnidad: '', totalPagado: '', cantidadComprada: '', stock: '', esPapeleria: false }

// Sheet para crear/editar un insumo. Reutilizable:
//  - InsumosPage lo usa para crear y editar desde la lista.
//  - RecetaDetail lo usa al tocar un ingrediente, para editarlo SIN salir de la
//    receta (te quedás en el producto).
//
// El componente solo maneja el formulario. La persistencia (id, fecha, etc.) la
// resuelve el padre en `onSubmit({ nombre, unidad, precioPorUnidad })`.
// `compras` se usa solo para mostrar de cuándo es el precio.
export default function InsumoEditSheet({ isOpen, insumo, compras = [], onClose, onSubmit }) {
  const [form, setForm] = useState(EMPTY)

  // Al abrir (o cambiar el insumo a editar) cargamos sus datos en el form.
  useEffect(() => {
    if (!isOpen) return
    setForm(
      insumo
        ? {
            nombre: insumo.nombre,
            unidad: insumo.unidad,
            precioPorUnidad: String(insumo.precioPorUnidad),
            totalPagado: '',
            cantidadComprada: '',
            stock: insumo.stock != null ? String(insumo.stock) : '',
            esPapeleria: !!insumo.esPapeleria,
          }
        : EMPTY,
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, insumo?.id])

  // Precio por unidad: si cargás total + cantidad, se calcula solo; si no,
  // mantiene el precio anterior.
  const total = parseFloat(form.totalPagado)
  const cantidad = parseFloat(form.cantidadComprada)
  const cargaPrecio = total > 0 && cantidad > 0
  const computedPrecio = cargaPrecio ? total / cantidad : parseFloat(form.precioPorUnidad) || 0

  const fechaPrecio = fechaDelPrecio(insumo, compras)

  const field = (k) => ({
    value: form[k],
    onChange: (e) => setForm((f) => ({ ...f, [k]: e.target.value })),
  })

  const submit = () => {
    const nombre = form.nombre.trim()
    if (!nombre || computedPrecio <= 0) return
    const data = { nombre, unidad: form.unidad, precioPorUnidad: computedPrecio, esPapeleria: form.esPapeleria }
    // Solo tocamos el stock si escribiste algo. Si lo dejás vacío se conserva el
    // stock actual (que se mueve solo con Compras/Ventas).
    if (form.stock !== '') data.stock = parseFloat(form.stock) || 0
    // Cargaste un precio (aunque dé igual al que había): vale desde hoy.
    if (cargaPrecio) data.fechaPrecio = new Date().toISOString().slice(0, 10)
    onSubmit(data)
  }

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title={insumo ? 'Editar insumo' : 'Nuevo insumo'}>
      <div className="space-y-4">
        <div>
          <label className="label">Nombre</label>
          <input {...field('nombre')} placeholder="Ej: Harina 000" className="input" />
        </div>
        <div>
          <label className="label">Unidad</label>
          <select {...field('unidad')} className="input bg-white">
            {UNIDADES.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </select>
        </div>

        <div className="flex gap-2">
          <div className="flex-1">
            <label className="label">Total pagado ($)</label>
            <input type="number" {...field('totalPagado')} placeholder="Ej: 6000" className="input" />
          </div>
          <div className="flex-1">
            <label className="label">Cantidad ({form.unidad})</label>
            <input type="number" {...field('cantidadComprada')} placeholder="Ej: 5" className="input" />
          </div>
        </div>

        <div>
          <label className="label">Precio por {form.unidad} ($)</label>
          <div className="input font-semibold text-brand-600 bg-gray-50">
            {computedPrecio > 0 ? computedPrecio.toLocaleString('es-AR', { maximumFractionDigits: 2 }) : '—'}
          </div>
          {cargaPrecio ? (
            <p className="text-[11px] text-gray-400 mt-1">Al guardar, el precio queda con fecha de hoy.</p>
          ) : fechaPrecio ? (
            <p className="text-[11px] text-gray-400 mt-1">
              Precio del {formatDate(fechaPrecio)}
              {insumo.fuentePrecio ? ` · ${insumo.fuentePrecio}` : ''}
            </p>
          ) : null}
        </div>

        <div>
          <label className="label">Stock actual ({form.unidad})</label>
          <input type="number" inputMode="decimal" {...field('stock')} placeholder="0" className="input" />
          <p className="text-[11px] text-gray-400 mt-1">Opcional. Cuánto tenés hoy; después se actualiza solo con Compras y Ventas.</p>
        </div>

        <label className="flex items-center justify-between gap-3 bg-brand-50 rounded-xl px-3 py-2.5 cursor-pointer">
          <div className="min-w-0">
            <span className="text-sm font-semibold text-gray-700">Es papelería / packaging</span>
            <p className="text-[11px] text-gray-400">Cajas, bandejas, bolsas… (para el aviso de productos sin packaging)</p>
          </div>
          <input
            type="checkbox"
            checked={form.esPapeleria}
            onChange={(e) => setForm((f) => ({ ...f, esPapeleria: e.target.checked }))}
            className="w-5 h-5 accent-brand-500 flex-shrink-0"
          />
        </label>

        <button
          onClick={submit}
          disabled={!form.nombre.trim() || computedPrecio <= 0}
          className="w-full py-3.5 rounded-2xl bg-brand-500 text-white font-bold text-base disabled:opacity-40 active:scale-95 transition-transform mt-2"
        >
          {insumo ? 'Guardar cambios' : 'Agregar insumo'}
        </button>
      </div>
    </BottomSheet>
  )
}
