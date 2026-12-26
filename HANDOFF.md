# Vitucakes — Handoff

App de costeo y precios de venta para una pastelería casera (uso personal de Vitu).

## Resumen rápido

- **Repo**: https://github.com/vitucakes/vitucakes (hasta 2026-07-05 estaba en `patriciovallerino/vitucakes`; GitHub redirige el viejo)
- **Live**: https://vitucakes.github.io/vitucakes/ (la URL vieja `patriciovallerino.github.io/vitucakes` dejó de existir con la transferencia)
- **Stack**: React 18 + Vite + Tailwind CSS + **Firebase (Firestore + Auth anónima)**
- **Storage**: **Firestore** (colección `vitucakes`, un doc por "tabla": `insumos`, `recetas`, `competidoras_user`, `meta`). Compartido y en vivo entre todos los dispositivos. Ya NO es `localStorage`.
- **Deploy**: GitHub Actions → GitHub Pages (auto en push a `main`)
- **Cuenta GitHub**: el repo es de **`vitucakes`** (mail `pvallerino@gmail.com`). El `gh` de la máquina de Patricio sigue autenticado como `patriciovallerino` (colaborador con write). Commits SIEMPRE con `pvallerino@gmail.com`.

## Cómo levantar

```bash
git clone https://github.com/vitucakes/vitucakes
cd vitucakes
npm install
npm run dev
```

Abre en `http://localhost:5173/` (en dev la `base` es `/`; en prod es `/vitucakes/`).

- **Node 20+ obligatorio** (con 18 puede fallar; en este repo hay `~/.nvm` con `v20`).
- ⚠️ **`npm run dev` pega contra la base de Firestore REAL** (los datos compartidos de Vitu). Si desbloqueás con el PIN en local y editás, le tocás los datos de producción. Para probar sin riesgo: no desbloquees, o usá un proyecto Firebase aparte cambiando `src/firebase.js`.
- El config de Firebase está committeado en `src/firebase.js` (no es secreto). Reglas de Firestore: ver sección de abajo.

## Decisiones de UI / naming (importante)

- **"Recetas" se renombró a "Productos"** en la UI. El código interno (variables, claves de `localStorage`, nombres de archivo: `RecetasPage`, `RecetaDetail`, etc.) **sigue usando "receta"** para no romper datos guardados. Cuando edites código y tengas dudas, hablale al user de "Productos" pero internamente seguís usando `recetas`.
- **Margen fijo en 3x** (`MARGEN = 3` en `utils/calc.js`). Selector de UI eliminado.
- **Gastos indirectos 10%** (`GASTOS_INDIRECTOS = 0.10`), discriminado en el desglose.
- **Idioma**: español rioplatense (vos, "tocá", etc.).
- **Diseño**: mobile-first, paleta rosa del logo (`brand.50–600` en `tailwind.config.js`).
- **Logo**: `public/logo.jpg` (1080×1080). Circular 48px a la izquierda del título en headers de Productos e Insumos. Favicon y apple-touch-icon también.

## Datos compartidos (Firebase) — arquitectura nueva (migración 2026-05)

Los datos viven en **Firestore** (proyecto `vitucakes`), no en `localStorage`.

- **`src/firebase.js`**: init de Firebase, Firestore con cache offline (IndexedDB) y login anónimo automático e invisible. El config NO es secreto (la seguridad la dan las reglas de Firestore).
- **`src/hooks/useSharedState.js`**: hook con la misma interfaz que `useLocalStorage` (`[valor, setValor]`) + 3er valor `loaded`. Real-time listener (`onSnapshot`), escrituras debounceadas (350ms) y guard contra el "eco" de la propia escritura. Un doc por "tabla" bajo la colección `vitucakes` (`insumos`, `recetas`, `competidoras_user`, `meta`), cada uno con un campo `value`.
- **Candado de edición** (`src/hooks/useEditGate.jsx`): lectura pública, edición detrás de **PIN** (hash SHA-256 en el archivo; lo conocen Vitu y Patricio). `canEdit` se persiste en `localStorage` por dispositivo. `<LockToggle/>` (🔒/🔓) está en los headers; cada control de edición se renderiza solo si `canEdit`. Para candado fuerte se puede migrar a Login con Google + allowlist de mails en las reglas.
- **`src/pages/InicializarDatos.jsx`**: pantalla de primera carga (cuando `meta.seeded` no existe). Opciones: *subir datos de este dispositivo* (lee el `localStorage` viejo), *importar backup JSON*, o *datos de fábrica*. Requiere PIN. Muestra conteos antes de confirmar.
- **`src/utils/seedData.js`**: helpers de seed (`readDeviceData`, `readBackupData`, `buildFactoryData`). `buildFactoryData` replica las migraciones viejas (precarga + v2) una sola vez.
- **Reglas Firestore**: `read: if true; write: if request.auth != null;` para `/vitucakes/{doc}`.

**Reglas a no romper**:
- `useSharedState` es la única vía de datos compartidos — no volver a `useLocalStorage` para insumos/recetas/competidoras.
- Las migraciones one-shot viejas (precarga, restore-orphans, v2) ya NO corren en `App.jsx`; su lógica vive una sola vez en `buildFactoryData()`.
- Tabla compartida nueva = otro doc en la colección `vitucakes` vía `useSharedState('nombre', inicial)`. Acordate de sumarla al export de `BackupPage`.

## Modelo de datos

```js
// Insumo
{
  id: string,                    // crypto.randomUUID()
  nombre: string,
  unidad: 'kg' | 'g' | 'l' | 'ml' | 'u' | 'cdas' | 'cdtas' | 'taza' | 'atado',
  precioPorUnidad: number,       // ARS por unidad
  fechaActualizacion: string,    // ISO 'YYYY-MM-DD' — se setea automáticamente a hoy al guardar
  updatedAt: number,             // timestamp ms de última edición (ya NO es la clave de orden)
  usos: number,                  // veces que se abrió/tocó — ES la clave de orden (desc). Opcional; ausente = 0
  fechaPrecio: string,           // ISO, de cuándo es el PRECIO (no cambia si editás solo nombre/stock). Opcional; ausente = se usa fechaActualizacion. Para mostrarla usar SIEMPRE `fechaDelPrecio(insumo, compras)` de utils/insumos.js
  fuentePrecio: string,          // de dónde salió el precio: 'El Granate' | 'Día' | 'A mano'. Opcional; ausente = sin badge. Se setea al aplicar una sugerencia (con su fuente) o al editar a mano (si cambió el precio). Se muestra como badge en la lista de Insumos.
}

// Receta (mostrada como "Producto" en UI)
{
  id: string,
  nombre: string,
  rinde: number,                 // cuántas unidades produce (informativo; NO divide el precio)
  unidadRinde: string,           // 'unidades', 'porciones', etc.
  ingredientes: [{ insumoId: string, cantidad: number }],
  componentes: [{ recetaId: string, cantidad: number }], // sub-productos: otras recetas que lleva. cantidad = UNIDADES del sub-producto (fracción = cantidad / sub.rinde). Opcional; ausente = []
  verificada: boolean,           // el user la cocinó y confirmó que las cantidades están bien. Opcional; ausente = sin verificar
  precioFijo: number | null,     // precio que el user cobra en la práctica. SOLO anotación: NO reemplaza al precio sugerido (costo × MARGEN), que sigue mandando en ventas, gestión y competencia
  descripcion: string,           // texto para "Mensaje para clientes" (se le concatena el precio)
  matchesCompetencia: [{ competidoraId, productoSlug }],     // matches confirmados
  rechazadosCompetencia: [{ competidoraId, productoSlug }],  // matches rechazados
  updatedAt: number,             // última edición (ya NO ordena)
  usos: number,                  // veces que se abrió el detalle — clave de orden (desc). Ausente = 0
  // Nota: el campo `margen` quedó en recetas viejas pero ya no se usa.
}
```

## Cálculo (utils/calc.js)

El precio de venta es el de la **receta ENTERA** (no por porción). `rinde` es informativo
y NO divide el precio — así se compara receta entera vs producto entero de la competencia.

```
costoInsumos = sum(cantidad × precioPorUnidad)
gastosIndirectos = costoInsumos × 0.10        // GASTOS_INDIRECTOS = 0.10
costoReceta (costo total) = costoInsumos × 1.10
precioVenta = costoReceta × MARGEN            // MARGEN = 3 (fijo). Receta entera.
```

## Reglas de UX importantes (NO romper)

- **Insumos: fecha auto-actualizada**. El campo `fechaActualizacion` se setea solo a `todayISO()` cada vez que se guarda un insumo (creación o edición de cualquier dato). NO existe un input editable para esto.
- **Insumos: precio calculado en vivo**. El input "Precio por X ($)" del formulario es un display **readonly**. Se calcula automáticamente desde "Total pagado" / "Cantidad". Si en edición no se cargan totales nuevos, mantiene el precio anterior.
- **Insumos: no se puede borrar uno en uso**. Si tocás el tachito y el insumo está usado en alguna receta, el modal lista las recetas y bloquea el borrado. Solo deja borrar huérfanos.
- **Actualizar precios: el OK final es manual**. Default: ningún ítem seleccionado. Después de tildar, el botón "Revisar y aplicar" abre un modal de confirmación con la lista de cambios. El user confirma explícitamente.
- **Regla "no bajar precio"**: si el precio scrapeado es menor o igual al actual del user, no se muestra como sugerencia. La regla está en el cliente, no en el script (`item.precio <= ins.precioPorUnidad → null`).
- **Equivalencia g↔ml**: para "Crema de leche" y "Miel", el scraper acepta indistintamente el peso en g o el volumen en ml, según `allowMlToG` / `allowGToMl` en las queries.
- **Sort de listas (Insumos y Productos): por MÁS usados** (PR #24). Campo `usos` descendente, empate alfabético (`a.nombre.localeCompare(b.nombre)`). `usos` sube +1 cada vez que se **abre** un producto (su detalle, en `App.jsx onSelect`) o un insumo (su edición, en `InsumosPage openEdit` y el efecto de `initialEditId`), y **solo si `canEdit`** — un viewer/cliente no reordena la lista de todos. Ya NO se ordena por `updatedAt`/recencia (el user lo pidió explícito). Arranca alfabético (todo en 0) y se acomoda con el uso real.
- **Migración de insumos huérfanos / precarga / v2**: esas migraciones one-shot que antes corrían en `App.jsx` sobre `localStorage` ya NO existen como tales. Su lógica de armado de datos de fábrica vive una sola vez en `buildFactoryData()` (`utils/seedData.js`), que se usa solo en la siembra inicial (`InicializarDatos`) o en "datos de fábrica" del Backup.

## Estructura

```
vitucakes/
├── src/
│   ├── App.jsx                  # Routing por estado, carga, gate de inicialización, seed
│   ├── main.jsx                 # Envuelve App en <EditGateProvider>
│   ├── index.css                # Tailwind + clases .input .label
│   ├── firebase.js              # Init Firebase: Firestore (cache offline) + auth anónima
│   ├── hooks/
│   │   ├── useSharedState.js    # [valor,setValor,loaded] contra Firestore (real-time). Reemplaza useLocalStorage
│   │   ├── useLocalStorage.js   # legacy — ya no se usa para datos compartidos
│   │   └── useEditGate.jsx      # Candado por PIN: EditGateProvider, useEditGate, <LockToggle/>, PinPrompt
│   ├── utils/
│   │   ├── calc.js              # Cálculos y constantes (MARGEN, GASTOS_INDIRECTOS). Precio = receta entera
│   │   ├── competencia.js       # Match recetas ↔ competencia (Jaccard + Levenshtein)
│   │   ├── stock.js             # Lógica pura de stock: compras suman, ventas restan según receta
│   │   ├── gestion.js           # Agregación por mes (facturado/comprado/ganancia) para Gestión
│   │   ├── ticket.js            # Parser del OCR de tickets → líneas de compra pre-cargadas
│   │   ├── papeleria.js         # Detección de insumos de packaging + productos sin packaging
│   │   ├── seedData.js          # Siembra inicial: readDeviceData / readBackupData / buildFactoryData
│   │   ├── scrapeGranate.js     # Scrape El Granate (insumos) vía proxy CORS
│   │   └── scrapeTiendanube.js  # Scrape genérico de cualquier Tiendanube
│   ├── components/
│   │   ├── BottomNav.jsx        # Tabs: Insumos, Productos (id 'recetas') + Compras/Ventas/Gestión solo con PIN
│   │   ├── BottomSheet.jsx
│   │   ├── PickerBuscador.jsx   # Selector con buscador para listas largas (insumos/productos)
│   │   ├── MatchManualSheet.jsx # Sheet con buscador para elegir match manual
│   │   ├── InsumoEditSheet.jsx  # Form de insumo reutilizable (InsumosPage + RecetaDetail inline)
│   │   ├── RecetaEditSheet.jsx  # Form de producto reutilizable (lista + detalle inline)
│   │   ├── CompraEditSheet.jsx  # Alta/edición de compra: OCR de fotos, paquetes, pregunta de costos
│   │   └── VentaEditSheet.jsx   # Alta/edición de venta: precios snapshot, aviso de stock
│   └── pages/
│       ├── InsumosPage.jsx      # CRUD insumos + "Actualizar precios". Sort por usos. Chip 📦 de stock siempre visible
│       ├── RecetasPage.jsx      # CRUD productos (file name legacy). Sort por usos. LockToggle en header
│       ├── RecetaDetail.jsx     # Detalle de producto. Controles de edición detrás de canEdit
│       ├── ActualizarPreciosPage.jsx  # Sugerencias de precios (El Granate + Día)
│       ├── ResolverMatchesPage.jsx    # Bulk review de matches con competencia
│       ├── AgregarCompetidoraPage.jsx # Agregar competidora con scrape en vivo
│       ├── ComprasPage.jsx      # Historial de compras: buscador + filtro fecha, editar/borrar
│       ├── VentasPage.jsx       # Historial de ventas: facturación, buscador + fecha, detalle al tocar
│       ├── GestionPage.jsx      # Control de gestión: ganancia por mes, promedio 3 meses, % s/ ventas
│       ├── MarcarPapeleriaPage.jsx    # Marcar insumos de packaging (se entra desde el aviso de Productos)
│       ├── RevisarStockPage.jsx       # Reconteo masivo de stock de todos los insumos (botón en Insumos)
│       ├── BackupPage.jsx       # Export/restore/reset de la base COMPARTIDA (no localStorage)
│       └── InicializarDatos.jsx # Primera carga (base vacía): subir de este dispositivo / backup / fábrica
├── public/
│   ├── precarga.json            # 167 insumos + 139 recetas (datos de fábrica)
│   ├── recetas_v2.json          # Migración v2 (insumos y recetas nuevas)
│   ├── precios_sugeridos.json   # Generado por el cron (El Granate)
│   ├── precios_dia.json         # Generado por el cron (Día / supermercado)
│   ├── competencia.json         # Generado por el cron (competidoras: Tiendanube/Empretienda/Woo)
│   └── logo.jpg
├── scripts/
│   ├── update-prices.mjs        # Cron: scrape de El Granate (insumos)
│   ├── update-precios-dia.mjs   # Cron: precios de insumos en Día (VTEX)
│   ├── update-competencia.mjs   # Cron: scrape de competidoras (3 plataformas)
│   ├── backup-firestore.mjs     # Backup semanal de Firestore a backups/ (launchd: chequea a diario 12:00, --si-hace-falta)
│   └── build-recetas-v2.mjs     # Generó recetas_v2.json (one-shot)
├── .github/workflows/
│   ├── deploy.yml               # Deploy a GH Pages en push a main
│   ├── update-prices.yml        # Cron lunes 23h ART (El Granate)
│   ├── update-precios-dia.yml   # Cron lunes 23:15 ART (Día)
│   └── update-competencia.yml   # Cron lunes 23:30 ART (competencia)
├── 0. Costeo y Ventas VITUCA CAKES.xlsx   # Excel original
└── vite.config.js               # base '/vitucakes/' en build, '/' en dev
```

## Sistema de actualización de precios desde El Granate

> ✅ **El Granate migró de Tiendanube a Odoo eCommerce (~2026-05). Scraper reescrito y funcionando (2026-06-01).** Lo que cambió vs Tiendanube: el sitemap sigue en `/sitemap.xml` (plano, ~665 productos) pero las URLs de producto son `/shop/<ref>-<slug>-<idOdoo>` (ej. `/shop/1575-chocolate-alpino-pins-con-leche-por-1-kg-4592`); el precio (con IVA) vive en `<span itemprop="price">11000.0</span>` (antes `"price_number"`); y el peso del slug tiene formatos nuevos. Última corrida: **34 insumos cubiertos, 0 errores.**

Distribuidora El Granate (https://www.distribuidoraelgranate.com.ar/) es una tienda Odoo de Lanús Oeste con catálogo público de insumos de pastelería. La app tiene un sistema de match entre los insumos de Vitucakes y los productos de El Granate.

### Cron semanal
- Workflow: `.github/workflows/update-prices.yml`
- Cron: `0 2 * * 2` (Martes 02:00 UTC = Lunes 23:00 ART)
- Script: `scripts/update-prices.mjs` (Node 20, sin dependencias)
- Output: `public/precios_sugeridos.json` (committed automáticamente si cambia)
- También: `workflow_dispatch` para correrlo manualmente desde GitHub Actions

### Scrape manual desde el browser
- Módulo: `src/utils/scrapeGranate.js`
- Usa el proxy CORS público `https://corsproxy.io/?` para evitar restricciones same-origin
- Pool de 5 fetches en paralelo
- Trigger: botón "Actualizar precios manualmente" en la pantalla `ActualizarPreciosPage`
- Cache: el resultado se guarda en `localStorage` clave `vitucakes_precios_sugeridos_cache` y se prefiere al JSON del cron en próximas aperturas

### Match insumo ↔ producto

El array `QUERIES` (duplicado en `scripts/update-prices.mjs` y `src/utils/scrapeGranate.js` — **mantenerlos sincronizados**) tiene la regla por insumo:

```js
{
  nombre: 'Harina 000',           // nombre EXACTO del insumo en Vitucakes
  unidad: 'g',                    // unidad del insumo del user
  keywords: ['harina-000-'],      // substring que debe contener el slug de la URL del producto
  exclude: ['0000', 'almendras'], // substring que descarta candidatos
}
```

El matching (Odoo):
1. Fetch del sitemap de El Granate (`/sitemap.xml`, plano)
2. Filtra URLs de `/shop/` (descarta `/shop/category/`)
3. Por cada query, busca URLs que matcheen al menos un keyword y no contengan exclude
4. Ordena candidatos por `scoreUrl` (prefiere retail: 1 kg / 500 g / 1 l por sobre bultos mayoristas)
5. Prueba los candidatos **en orden hasta `MAX_TRY=6`**: parsea el peso del slug (`parseWeight`), chequea unidad y fetcha la página. **Se queda con el primero que tenga peso parseable, unidad compatible y precio > 0** — así saltea productos agotados (Odoo les pone precio `0.0`) o en otra unidad, en vez de rendirse con el primer candidato.
6. El precio sale de `<span itemprop="price">N</span>` (con IVA; fallback: primer `oe_currency_value`, formato AR `11.000,00`)
7. `parseWeight` entiende `por-1-kg`, `por-1-kilo`, `1-kg`/`10-kg` (sin "por"), `por-500-grs`, `por-90grs`, `x-100grs`, `por-30cc`/`por-500cc`, `por-3-litros`, `por-2-5-kg` (=2,5 kg) y `por-kg`/`por-kilo` sin número (=1 kg)
8. Calcula precio por unidad

### Insumos cubiertos (66 — ampliado 2026-09-27; antes 34)


**Agregados 2026-09-27 (+20):** Oreos, Chocolinas, Galletitas lincoln, Queso Crema (La Paulina 4 kg: excluye Milkaut/290grs/doble-crema), Cacao alcalino, Canela, Cebolla deshidratada, Oregano, Pan rallado, Pasas de uva, Albúmina, LECHE CONDENSADA (insumo duplicado de "Leche condensada"), Membrillo, Rocklets (excluye mini), Frambuesas (congeladas), Cerezas, Aceite (girasol, excluye oliva), Sal (sal fina), Leche (entera La Serenísima 12 L), Mayonesa. Corrida verificada: **54 items, 0 errores**.

**2da tanda 2026-09-27 (+12, revisados los 124 insumos restantes a mano):** Maicena (almidón de maíz 10 kg), frutos rojos congelados (frutos del bosque), granas de color, Azúcar granulada (granella, rosca de pascua), Ricota, Frutas abrillantadas (fruta escurrida), Rocklets Argentina, Crema de chocolate (Ledevit, `allowMlToG`), grasa (Ramgras 10 kg), y **por UNIDAD**: Lata de durazno y atun (`porEnvase: true` → cada producto = 1 u) y Ferrero rocher (slug `3-unidades` → precio por bombón). Soporte nuevo en ambos scrapers: `parseUnidades(q, slug)` para `unidad: 'u'` (lee `N-unidades` del slug o usa `porEnvase`). Corrida: **66 items, 0 errores**, sin regresiones en los 54 previos. **El Granate NO vende packaging** (solo mangas descartables chica/mediana/grande, sin cantidad por pack → no mapeables a N°2/N°4): los 53 insumos de papelería quedan en Excel/manual. Se encontraron cruzando los 178 insumos contra los 669 productos del sitemap y curando a mano (el match automático tira falsos positivos: "Leche"→"chocolate con leche", "Sal"→"manteca con sal", "Batata"→"dulce de batata").
Harina 000, Harina 0000, Harina de almendras, Harina leudante, Azúcar, Azúcar impalpable, Azucar Negra, Cacao, Fecula de Mandioca, Manteca, Margarina, Chips de chocolate, Chocolate, Coco rayado, Almedras, Nuez, Caju, Levadura, Polvo de hornear, Bicarbonato de sodio, Gelatina Sin Sabor, Esencia de vainilla, Dulce de leche, Crema de leche (g≡ml), Leche condensada, Avena, Nutella, Mermelada Frambuesa, Miel (ml≡g), Salvado de trigo, Extracto de malta, Pasta ballina, Pasta de goma, Mix frutos secos.

(La migración a Odoo + el barrido de candidatos sumó varios que antes no matcheaban: Azucar Negra, Cacao, Fecula de Mandioca, Manteca, Margarina, Chips de chocolate, Coco rayado, Almedras, Polvo de hornear, Gelatina Sin Sabor, Dulce de leche, Salvado de trigo.)

### Insumos sin match (todavía)

**Revisados el 2026-09-27 y NO agregados a propósito** (además de todo el packaging): Premezcla (la de Vitu es **sin TACC para repostería**; El Granate solo tiene sin gluten para pan/pizza/pastas), Colorante / Colorante liposoluble / oro y Saborizante (decenas de variantes; el oro no publica tamaño), Tapas de empanada copetín (solo venden criollas), frescos y fiambres (Huevo, Limón, Tomate, Frutilla, Lechuga, Zanahoria, quesos semiduro/fimbre/mascarpone, jamón, pollo, carne). Y de la 1ra revisión: Grasa (solo en bultos de 10-20 kg y de marca desconocida), Vainillas (El Granate vende "por 36 unidades" y el insumo es por paquete), Mangas descartables / Ferrero / Atún (se venden por unidad o pack: el scraper calcula por peso), Colorantes / Premezcla / Crema de chocolate (decenas de variantes, hace falta saber cuál usa Vitu), Merenguitos (solo hay con chocolate). Tomate / Batata / Cebolla fresca / Limón / Frutilla: El Granate no vende ese producto.

Cacao alcalino, Cerezas, Frutas abrillantadas, Saborizante, Colorante, Granas de color, Semillas de amapola, Pasas de uva. No están en `QUERIES` (algunos no están en El Granate o tienen nombre raro). Los cubre Día si están ahí.

Para agregar uno: editar `QUERIES` en **ambos** archivos (script `.mjs` y utils `.js` — mantenerlos sincronizados), correr `node scripts/update-prices.mjs` localmente para verificar, commit y push.

### Flujo del user

1. Tab **Insumos** → tocar pill rosa "Actualizar precios" en el header
2. La pantalla `ActualizarPreciosPage`:
   - Carga primero el cache local; si no hay, fetcha `public/precios_sugeridos.json`
   - Filtra sugerencias donde el insumo del user existe (match por nombre exacto)
   - Aplica regla "no bajar precio"
   - Lista con checkboxes, **default sin selección**
3. Tildá los que querés actualizar
4. Tocá "Revisar y aplicar (N)" → modal con lista de cambios → "Confirmar"
5. Los insumos quedan actualizados con `fechaActualizacion = hoy` y `updatedAt` incremental (todos juntos arriba en la lista)
6. Si querés precios al día sin esperar al lunes: botón "Actualizar precios manualmente" → scrape live desde el browser (~30s)

## Segunda fuente de precios de insumos: Día (supermercado) — PR #28

**Día es FALLBACK de El Granate**: en `ActualizarPreciosPage` solo se muestran sugerencias de Día para los insumos que **El Granate NO trae** (no encontró precio). El Granate es la fuente principal. Precios de Día vía su API pública VTEX.

> 🥇 **REGLA DE ORO — NUNCA bajar un precio de insumo.** Aplica a **TODO costo importado/scrapeado, de cualquier fuente** (El Granate, Día, y cualquiera que se agregue): solo se sugiere/actualiza si el precio nuevo es MAYOR al actual (`item.precio <= ins.precioPorUnidad → se descarta`). El filtro está centralizado en `sugerencias` de `ActualizarPreciosPage`, por donde pasan todas las fuentes. (Las ediciones MANUALES del user sí pueden bajar — son a propósito; la regla es solo para imports.) No tocar.
>
> ⚠️ **ÚNICA EXCEPCIÓN (acordada con el user el 2026-09-25):** El Granate puede sugerir **bajar** un precio **solo si el precio actual vino de Día** (`ins.fuentePrecio === 'Día'`) — flag `baja` en la sugerencia, card en verde "↓ X%" con aviso de revisar el producto, y el user confirma uno por uno (nada se aplica solo). Compra / A mano / Excel (sin `fuentePrecio`) siguen protegidos. Ver "Último estado (2026-09-25)". **No revertir: es a propósito.**

**Baseline de precios (Excel original):** los precios originales de insumos están en `0. Costeo y Ventas VITUCA CAKES.xlsx`, hoja **Insumos**, columna **CU** (Costo Unitario = precio por unidad). Invariante: el precio actual de cada insumo debe ser **≥** su CU del Excel. Validado el **2026-06-01**: de 169 insumos comparables, **0 por debajo** del Excel (7 insumos nuevos sin baseline: Sal, Queso Mascarpone, Albúmina, Canela, Pan rallado, Film, Rollo alumnio). Para re-validar: leer la hoja Insumos (col CU) con pandas y comparar por nombre contra los insumos de Firestore.

- Workflow: `.github/workflows/update-precios-dia.yml` — cron lunes 23:15 ART (15 min después de El Granate).
- Script: `scripts/update-precios-dia.mjs` (Node 20, sin deps). **Busca TODOS los insumos** (no una lista curada): lee la lista real de insumos de **Firestore vía REST** (`firestore.googleapis.com/.../vitucakes/insumos`, lectura pública con el apiKey) y para cada uno pega a la API VTEX de Día (`…/products/search?ft=<term>`). Dos modos de match:
  - **OVERRIDES** (array curado, `nombre` exacto + `ft`/`head`/`include`/`exclude`/`allowMlToG`/`allowGToMl`/`porEnvase`): control fino para staples ambiguos (harina 000 vs 0000, azúcar común vs impalpable, verdura fresca vs procesada) y productos contados por envase (atún, lata, jugo).
  - **Genérico** (resto de insumos): `significantTokens()` saca las palabras clave del nombre; un producto matchea si **empieza con la palabra principal** del insumo Y contiene todas las demás (evita "Ravioles Ricota", "Postre con Rocklets", "Té Limón", etc.). `parseSize()` saca el tamaño (incluye "x Kg" sin número = 1 kg); `precioEnUnidad()` convierte a la unidad del insumo (g/kg/ml/l). `unidad: 'u'` → `porEnvase` (precio por pieza; descarta bultos "x kg"). Unidades `cdas/cdtas/taza/atado` se saltean.
  - `get()` **reintenta** ante `ECONNRESET` (Día corta conexiones si le pegás muy seguido) + throttle de 120ms.
- Output: `public/precios_dia.json` (mismo formato que `precios_sugeridos.json`) — cada item con `match: 'curado' | 'auto'`. Última corrida (2026-06-01): **70 items** (57 curados + 13 auto) de 176 insumos; el resto (packaging: cajas/bolsas/bandejas/etiquetas/etc.) Día no lo vende.
- **Coto se descartó**: SPA detrás de un WAF de Fortinet, no scrapeable por cron con fetch.
- En `ActualizarPreciosPage` se cargan ambas fuentes y se mergean: las sugerencias de Día se **filtran a las que El Granate NO cubre** (`cubiertosPorGranate` = nombres con item en `precios_sugeridos.json`) — El Granate manda como referencia ("si lo tiene El Granate, ok"), Día compara todo lo demás. Cada sugerencia lleva `fuente` con badge; key de selección `insumoId|fuente`. Para forzar un match fino, agregar un OVERRIDE; los insumos nuevos se buscan solos (genérico) sin tocar el script.

## Sistema de competencia (PR #15 y #16)

Vitucakes muestra precios de referencia de pastelerías competidoras al lado del propio.

### Cron semanal de competencia
- Workflow: `.github/workflows/update-competencia.yml`
- Cron: lunes 23:30 ART (30 min después del de precios, para no pisarse)
- Script: `scripts/update-competencia.mjs` (Node 20, sin deps)
- Output: `public/competencia.json`
- Array `COMPETIDORAS` en el script lista las "oficiales" (committeadas al repo). Cada una tiene un `type`: **tiendanube** (Candelitte), **empretienda** (Memo La Pastelería, Silnari) o **woocommerce** (Delicias del Corazón). El scraper detecta el sitemap y el formato de precio según el `type` (PR #27).
- **Delicias del Corazón** además vende insumos/herramientas y tortas de diseño custom que Vitu no hace. Por eso usa la **WooCommerce Store API** filtrada por un allowlist de categorías de pastelería (campo `categorias`: pasteleria, tartas, macarons, postres, alfajores, drip-cakes) → trae solo lo comparable a lo que vende Vitu (~173 productos, no 448). Editar `categorias` en el script para ajustar.

### Modelo de datos competencia
```js
// public/competencia.json
{
  generadoEn: ISO,
  competidoras: [{
    id, nombre, fuente,
    productos: [{ slug, nombre, descripcion, precio, url }],
    errores: [...],
    updatedAt: ISO,
  }]
}

// Firestore: vitucakes/competidoras_user (antes era localStorage; ahora compartido)
// Mismo formato, pero son las que el user agregó desde la app.
// Se mergean con las oficiales via mergeCompetidoras() en utils/competencia.js.
// Si hay colisión por id, gana la oficial.

// En cada receta:
{
  ...,
  matchesCompetencia: [{ competidoraId, productoSlug }],
  rechazadosCompetencia: [{ competidoraId, productoSlug }],
}
```

### UX del matching
1. En **Productos** aparece el pill **🤔** cuando hay competidoras cargadas (con número si hay matches pendientes).
2. **ResolverMatchesPage** lista las recetas sin match agrupadas en "con sugerencia automática" (Sí / No / Elegir otro) y "sin sugerencia" (Elegir manualmente).
3. **Match automático** (score Jaccard + Levenshtein, `MATCH_THRESHOLD = 0.3`): se calcula en `proponerSugerencia()` (utils/competencia.js). El tokenizador descarta **stopwords genéricas de postre** (`torta/tortas/cake/tarta/tartas/pie`) y **tokens de tamaño/número** (`22cm`, `2kg`, etc.) para que no generen matches espurios. Antes, con 240 productos y umbral 0.25, "Carrot Cake" matcheaba con cualquier "Drip Cake" (compartían "cake") y al rechazar uno aparecía otro idéntico — eso se arregló (PR #31).
4. **Match manual**: `MatchManualSheet` con buscador (filtra por nombre + descripción). Resuelve casos como "Lemon pie" ↔ "Alimonada" donde los nombres no coinciden pero la descripción menciona limón.
5. **Resolver Page tiene un botón "+ Competidora"** que lleva a `AgregarCompetidoraPage`. El user pega URL de un Tiendanube → `scrapeTiendanube` en vivo (proxy CORS, mismo patrón que `scrapeGranate`) → muestra productos → guarda en `vitucakes_competidoras_user`.
6. **Sumar competidora user al cron oficial**: la app abre un GitHub Issue prefilled (botón "Pedir sumarla al cron semanal"). El admin lo ve, agrega al array `COMPETIDORAS` de `update-competencia.mjs`, mergea PR, queda automática.

### Promesa: "no preguntar lo que ya validé"
Una vez confirmado un match, `recetasParaResolver()` excluye esa receta. La próxima corrida del cron actualiza el precio pero NO vuelve a preguntar. Solo se vuelve a preguntar si el slug del producto cambió en la competencia (raro).

### Reglas a no romper en competencia
- `mergeCompetidoras()` es la única fuente para la lista combinada — no leer `competencia.competidoras` directo en pantallas, pasar la mergeada.
- Los IDs de competidoras user se generan de `idFromHost(sitemapUrl)` (en `AgregarCompetidoraPage.jsx`) — si dos users agregan la misma URL, el id colisiona y se trata como la misma.
- El scraper de `update-competencia.mjs` soporta 3 plataformas vía `type`: **tiendanube** (`/productos/<slug>/`, precio `price_number`), **empretienda** (`/<categoria>/<slug>`, precio `meta product:price:amount`) y **woocommerce** (sitemap índice → `product-sitemap` → `/producto/<slug>/`, precio JSON-LD). Para sumar otra plataforma, agregar un `type` y su lógica de sitemap/precio.
- El scrape EN VIVO de competidoras agregadas por el user (`AgregarCompetidoraPage` / `scrapeTiendanube.js`) sigue siendo solo Tiendanube — el multi-plataforma está solo en el cron.

## Backup de datos del user

Los datos viven en **Firestore** (compartidos, en la nube) — ya NO se pierden al cambiar de celu. La pantalla **BackupPage** (botón 💾 en el header de Productos; visible siempre que `canEdit`, o cuando hace ≥14 días que no se baja una copia) permite:
- **Descargar copia**: JSON con `insumos`, `recetas`, `competidoras_user`. Formato `{ app, version, exportadoEn, datos: { vitucakes_* } }`, compatible con backups viejos. Abierto para todos (export no requiere PIN).
- **Restaurar**: sube un JSON y reemplaza la base compartida (detrás de PIN).
- **Datos de fábrica**: reemplaza la base con la precarga inicial vía `buildFactoryData()` (detrás de PIN).

`BackupPage` recibe de `App.jsx` los datos compartidos (`data`) + un `onApply(data)` que escribe a Firestore con los setters de `useSharedState`. Si agregás una "tabla" compartida nueva, sumala al export y al `onApply`.

## Hecho

- CRUD completo de Productos e Insumos
- Buscador en ambas listas
- Calculadora de precio en form de Insumos (en vivo, no editable)
- Aviso ⚠️ en lista y detalle si una receta tiene un insumo borrado o con precio 0
- Desglose de costos con barras horizontales por ingrediente
- Hero card con precio de venta destacado
- Bottom sheet para forms (mobile-friendly)
- Auto-precarga desde `precarga.json` en primer uso (flag `vitucakes_precarga_done`)
- Restauración automática de insumos del precarga si las recetas los siguen referenciando (flag `vitucakes_restore_orphans_v1`)
- Migración v2 con insumos + recetas nuevas (flag `vitucakes_recetas_v2_done`)
- Orden de listas por **más usados** (`usos` desc, tiebreak alfabético) — PR #24
- Fecha de actualización auto al guardar insumo
- Deploy automático a GitHub Pages
- Logo, favicon, apple-touch-icon
- Sistema completo de actualización de precios desde El Granate (cron + manual)
- Bloqueo de borrado de insumos en uso
- Modal de confirmación antes de aplicar precios
- **Sistema de competencia con match interactivo** (sugerencia automática + match manual + comparador) — PR #15
- **Agregar competidoras desde la app** con scrape en vivo + flujo de sumarlas al cron oficial via Issue — PR #16
- **Backup de datos** (export/import JSON + reset) — ahora opera sobre la base compartida
- **Datos compartidos en la nube (Firebase/Firestore)** — todos los dispositivos ven y editan lo mismo, en vivo. Migración de `localStorage` → Firestore (PR #23)
- **Candado de edición por PIN** — lectura pública para todos, edición detrás de PIN (Vitu y Patricio). PR #23
- **Pantalla de primera carga** (`InicializarDatos`) — siembra inicial sin pisar los datos reales del user. PR #23
- **Orden por los más usados** (`usos`) en Insumos y Productos, en vez de por recencia. PR #24
- **Editar insumo desde la receta** sin salir del producto (sheet inline). PR #26
- **Competencia multi-plataforma** (Tiendanube + Empretienda + WooCommerce) + Memo, Silnari, Delicias. PR #27
- **Precios de insumos desde Día** (supermercado, VTEX) como 2da fuente en "Actualizar precios". PR #28

## Pendiente / a terminar

1. ~~Extender scraper para Empretienda~~ ✅ **HECHO (PR #27)**: el cron soporta Tiendanube + Empretienda + WooCommerce. Memo La Pastelería, Silnari y Delicias del Corazón ya están en el comparador. (El scrape EN VIVO de `AgregarCompetidoraPage` sigue solo Tiendanube — pendiente si se quiere.)
2. ~~Sumar Nati's Pastelería al cron~~ ✅ **HECHO (2026-06-07, PR #37)**: agregada a `COMPETIDORAS` (`type: 'tiendanube'`) con `excludeSlugs` para descartar cursos/recetarios, objetos (taza/cuenco/clavel/tag), mesas dulces, tortas a medida, boxes/cajas surtidos y borradores `-copia`. 69 productos, 0 errores.
   - ~~Acotar Delicias del Corazón~~ ✅ hecho: usa la Store API filtrada por categorías (campo `categorias`).
3. ~~Reescribir el scraper de El Granate~~ ✅ **HECHO (2026-06-01)**: portado de Tiendanube a Odoo (`/shop/` + `itemprop=price` + barrido de candidatos hasta precio válido). 34 insumos, 0 errores. Ambos archivos (`update-prices.mjs` y `scrapeGranate.js`) en sync.
4. Resto del cron de El Granate: ~8 insumos niche siguen sin match (Cacao alcalino, Cerezas, Frutas abrillantadas, Saborizante, Colorante, Granas de color, Semillas de amapola, Pasas de uva). Los cubre Día si están.
5. La usuaria iba a mandar un PDF con recetas para revalidar la precarga (no llegó a mandarlo).
6. PWA + Vercel: PR #14 quedó **cerrado sin mergear**. Si en el futuro queremos instalable en iOS / URL más linda, retomar de cero (no la rama, está borrada).

## Conversación previa relevante

- Logo del negocio: rolling pin + whisk en un trazo rosa salmón, texto "VITUCAKES — PASTELERIA 100% CASERA"
- Quería app móvil corriendo en GitHub Pages, uso personal
- Confirmó "200% de ganancia" = 3x sobre el costo total (incluyendo indirectos)
- Pidió que las listas se ordenen "por las que más entre, modifique, etc"
- Reportó "no veo modificada la version del github" — era cache del browser; el deploy estaba OK
- Pidió que el botón "Actualizar precios manualmente" haga todo solo, sin abrir GitHub (→ se hizo con proxy CORS)
- Quiso dar el OK final a la actualización masiva → modal de confirmación con default sin selección
- Borró "Almedras" sin querer → se agregó migración para restaurar huérfanos

## Si tenés que retomar

1. Cloná el repo (o si ya está local, `git pull`), `npm install`, `npm run dev`
2. Leé este doc completo + el README.md
3. Mirá `src/App.jsx` para entender el flujo y las migraciones
4. Para deploy: cualquier push a `main` se publica solo en ~30s vía GitHub Actions
5. Para tocar el scraper de El Granate: editar `QUERIES` en **ambos** archivos (script `update-prices.mjs` y utils `scrapeGranate.js`), después `node scripts/update-prices.mjs` para verificar
6. Para agregar una competidora oficial al cron: agregar entrada al array `COMPETIDORAS` en `scripts/update-competencia.mjs`, correr `node scripts/update-competencia.mjs` localmente para verificar
7. **Node 20+ obligatorio** (con 18 falla por un tema de `crypto` global en dep transitiva)

## Cómo levantar sin GitHub ni Claude (solo con esta carpeta)

**Guía completa, paso a paso, asumiendo cero conocimiento**: [RECONSTRUIR.md](./RECONSTRUIR.md).

Resumen:
- Local: `bash arrancar.sh` (o `npm install && npm run dev`)
- Build estático: `bash publicar.sh` (o `npm run build`) → `dist/` se puede subir a Netlify Drop, Cloudflare Pages, Vercel, o servidor propio
- Datos del user: viven en **Firestore** (nube), ya NO se pierden al cambiar de celu. La pantalla **BackupPage** (💾 en Productos) baja una copia JSON extra. **Ojo**: si reconstruís la app en otro hosting sin el mismo proyecto Firebase (config en `src/firebase.js`), no vas a tener los datos — necesitás ese proyecto o sembrar de cero desde un backup. Para correr 100% offline/sin nube habría que volver a `useLocalStorage` (ver git antes de la migración a Firebase).

## Último estado (2026-12-26)

- **Fecha del precio en "Editar insumo"** (pedido del user): debajo de "Precio por X" se lee "Precio del 04/12/2026 · Compra" (fecha + fuente si tiene). Lógica en `utils/insumos.js`: `fechaDelPrecio(insumo, compras)` = la más nueva entre `fechaPrecio` (campo nuevo; si falta, `fechaActualizacion`) y la última compra hecha a ese MISMO precio (si se volvió a pagar igual, el precio sigue vigente). `fechaPrecio` se escribe al aplicar una sugerencia, al cargar total + cantidad en el form y cuando una compra cambia el costo (ahí va la fecha de la compra). Editar solo stock/nombre la conserva. "Tu precio del…" en Actualizar precios usa la misma función. No hubo migración de datos. App le pasa `compras` a InsumosPage, RecetaDetail y ActualizarPreciosPage.
- `editarInsumo()` (mismo archivo) unifica el guardado del form desde la lista y desde el detalle del producto. De paso corrige que editar un precio **desde el producto** no ponía la fuente en "A mano".
- ✅ **Backup semanal ARREGLADO (2026-12-26)**. Estuvo roto en silencio desde el 2026-07-05: el launchd `com.vitucakes.backup` tenía su log DENTRO de Google Drive, launchd no lo puede abrir y el trabajo moría sin arrancar (`last exit code = 78 EX_CONFIG`, `spawn failed`). Además, dos domingos falló por falta de red al despertar la Mac y no reintentaba. Ahora:
  - Log en `~/Library/Logs/vitucakes-backup.log`. **No volver a ponerlo en Drive.**
  - Corre **todos los días 12:00** y al iniciar sesión, con `--si-hace-falta`: hace backup solo si el último tiene 7 días o más (un día fallido se recupera al siguiente).
  - El script reintenta la red (10 s, 30 s, 60 s) y no guarda si insumos o recetas vienen vacíos.
  - Si falla, notificación de macOS (`terminal-notifier`).
  - Verificado disparándolo por launchd: lee y escribe en Drive, exit 0.
  - Chequear salud: `launchctl print gui/$(id -u)/com.vitucakes.backup | grep "last exit"` (tiene que dar 0) y la fecha del último archivo en `backups/`.
- Dato corregido: "Caja maletin kraf 25x25x15" con `fechaPrecio: 2026-05-23` (los backups muestran que los $982 son de esa fecha; figuraba 29/08 por otra edición).

### Antes (2026-09-25)

- 🐞 **"No toma la info de El Granate" — diagnóstico y fix.** El cron de El Granate funcionaba bien (34 insumos, 0 errores) y los 34 matcheaban por nombre, pero la app **descartaba los 34** por la regla de oro: en todos, el precio actual era ≥ al de El Granate. Causa raíz: **El Granate estuvo caído dos veces** (0 items entre 2026-05-12 y 06-01, y otra vez la semana del 06-16). En esas ventanas `cubiertosPorGranate` quedaba vacío y **Día ofrecía TODO**; se aplicaron precios de Día, que son **paquetitos minoristas** (coco 25 g, nuez 100 g, chocolate 100 g → 2-3× más caros por gramo) y a veces **productos equivocados** (para "Gelatina Sin Sabor" Día había matcheado "Gelatina Reducida **Sabor Frambuesa** 20 Gr"). Al volver El Granate, "nunca bajar" los dejó trabados arriba para siempre. Eran **12 insumos con `fuentePrecio: 'Día'`**: Chocolate (33,63→11 /g, −67%), Miel (−67%), Esencia de vainilla (−60%), Azúcar impalpable (−62%), Gelatina Sin Sabor (−61%), Coco rayado (−60%), Nuez (−59%), Polvo de hornear (−57%), Margarina (−51%), Manteca (−25%), Levadura (−10%), Dulce de leche (−9%).
  - **Decisión del user:** El Granate corrige a Día (excepción documentada en la regla de oro y en CLAUDE.md). Implementado en `sugerencias` de `ActualizarPreciosPage` (`corrigeDia = esGranate && baja && ins.fuentePrecio === 'Día'`); orden: primero las que suben, después las bajas (mayor baja arriba). **No se aplicó ninguna:** quedan como sugerencias para que el user confirme mirando el producto matcheado (ojo: "Chocolate" matchea *Chocolate Alpino Pins Con Leche* y "Margarina" matchea *Margarina Hojaldre Premium 5 Kg* — si Vitu usa otro tipo, no aplicar).
  - Quedan protegidos y **no** aparecen aunque El Granate sea más barato: los de **Compra** (Fécula de Mandioca 7 vs 3,5; Mix frutos secos 43,6 vs 22) y los **sin fuente** / Excel (Azúcar 1,4 vs 1,1; Cacao 36,1 vs 32; **Bicarbonato 16,64 vs 5, −70%**; Leche condensada; Nutella). Si alguno está mal, se corrige a mano en el insumo.
- 🐞 **Bug aparte — el cache del scrape manual tapaba al cron para siempre**: `ActualizarPreciosPage` leía `localStorage[vitucakes_precios_sugeridos_cache]` y si existía **no volvía a pedir el JSON del cron nunca más** en ese dispositivo (bastaba tocar "Actualizar manualmente" una vez). Ahora se muestran ambos y **gana el más nuevo por `generadoEn`**; los fetch van con `cache: 'no-store'`; y un scrape manual que vuelve **vacío** (proxy CORS caído, web cambiada) ya **no pisa** el cache (antes escondía El Granate para siempre).
- **Correcciones ↓ de El Granate APLICADAS (2026-09-27, OK del user)**: las 17 pendientes sobre precios de Día pasaron al precio de El Granate (fuente "El Granate", fecha 2026-09-27), vía transacción que re-verifica `fuentePrecio === 'Día'` y El Granate < actual: Esencia de vainilla 11,10→4,40 (54 recetas), Azúcar impalpable 6,91→2,60 (47), Polvo de hornear 21,02→9, Levadura 9,82→8,80, Miel 13,81→4,50, Coco rayado 30,04→12, frutos rojos 22,83→14, Gelatina 46,50→18, Membrillo 5,56→3,75, **Margarina 10,18→5,60 (para masa: se corrigió el match, antes tomaba la de hojaldre — `exclude: ['hojaldre']`)**, Pasas 17,59→6, Canela 70,08→16, Cebolla deshidratada 33,30→17, Orégano 35→7, Pan rallado 2,35→1,96, grasa 6,80→3,50, LECHE CONDENSADA 11,14→10,13. Quedan 20 con fuente Día: 18 que El Granate no vende y 2 donde Día es más barato (Lata de durazno, Mayonesa). También: `aplicar()` de `ActualizarPreciosPage` ahora redondea a 2 decimales.
- **Datos raros detectados al ampliar El Granate (2026-09-27)**: (1) ✅ **CORREGIDO** — **Vainillas** está en `u` (paquete, $1.576) pero *Heladitos x 6* la usaba con **148** y *DESAYUNO MINI TORTA* con **74** (gramos cargados como unidades; el paquete pesa justo 148 g) → precio sugerido $787.651 y $472.794. Con OK del user se pasaron a **1 u y 0,5 u** (transacción): ahora $23.133 y $90.535. (2) **Ferrero rocher** a $53,33/u (Excel) vs $1.133 real en El Granate → las tortas Ferrero están subvaluadas ~$14.000; aparece como sugerencia ↑ en Actualizar precios. (3) **Maicena** a $8/g (Excel, 18 recetas) vs $1,90/g en El Granate: protegido por la regla (Excel) → corregir a mano o se actualiza sola con la próxima compra.
- **"¿Por qué Oreo toma de Día y no de El Granate?" (2026-09-27)**: porque El Granate busca una lista FIJA de insumos (`QUERIES`, duplicada en `scripts/update-prices.mjs` y `src/utils/scrapeGranate.js`) y tenía solo 34 de 178; lo que no está ahí cae en Día. Se amplió a **54** (ver "Insumos cubiertos"). Con los precios reales de la web se detectó que **Oreos del 25/09 eran 6 paquetes ($1.700 c/u = $10.200), no 10** como se había deducido: se corrigió la compra a 702 g, costo $14,53/g y stock −468 g. Chocolinas ($1.900 × 6) y Lincoln ($1.600 × 4) quedaron **confirmados** por el precio publicado. Tip: para deducir paquetes de una compra, usar el precio de la web de El Granate, no suposiciones.
- 🐞 **"Compré en El Granate y no veo impacto" (2026-09-25)** — dos problemas en las 3 compras del día:
  1. **Una compra más barata no bajaba el costo** (`aplicarCompraAInsumos` solo subía). Decisión del user: *el costo pasa a ser lo que pagaste, aunque sea más barato*. Ahora el modal de guardado de `CompraEditSheet` lista las líneas que **suben (↑) o bajan (↓)**, y `aplicarCompraAInsumos` baja **solo** con `actualizaPrecio: true` explícito (compras viejas sin flag nunca bajan; `false` = no tocar).
  2. **Error de carga que disparó costos**: Oreos (117 g por $10.200 → $87/g), Chocolinas (250 g por $11.400 → $45,6/g) y Galletitas Lincoln (153 g por $6.400 → $41,8/g) tenían el peso de **UN paquete** con el total de varios, y el modal viejo los aplicó; Manteca tenía **25.000 g** en vez de 2.500 (sumó 22,5 kg de stock de más). Nuevo detector `precioSospechoso` en `utils/stock.js` (umbrales **asimétricos**: ≥2,5× sube o ≤0,2× baja — pasar de súper a distribuidora da 0,3-0,5× y es legítimo): aviso rojo en la línea ("¿cargaste el peso de un solo paquete?" / "¿se escapó un cero?") y en el modal esas líneas arrancan **destildadas**. Testeado con 14 checks incl. los casos reales del día.
  - **Datos corregidos** (transacción sobre `compras` + `insumos`, stock ajustado por diferencia): Oreos 1.170 g (10 paq.) → $8,72/g, Chocolinas 1.500 g (6) → $7,60, Lincoln 612 g (4, **cantidad deducida del precio por paquete, a confirmar por el user**) → $10,46, Manteca 2.500 g → $11,20; y costo = lo pagado en Harina 0000 $1,20, Queso Crema $6,50, Nuez $19, Dulce de leche $3,40, Chocolate $10 y (a pedido del user) Queso semiduro $8,29 — este último comprado en otro lado, no en El Granate.
- **Receta "Chipa 1/2 kg" → "Chipa 250 g" (dato, 2026-09-25)**: el user la cocinó ×4 y rindió 1,75 kg (→ 1 receta = 437,5 g), así que se escaló ×4/7 para que rinda 250 g y se renombró (decisión del user: un solo producto; para vender 1/2 kg se cargan 2 unidades). Nuevas cantidades: Fécula 257,14 g, Queso semiduro 142,86 g, Manteca 80 g, Leche 57,14 ml, Huevo 1,14 u, Sal 5,71 g; **Bolsa de madera queda en 1** (el packaging no se escala). Rinde sigue en "1 unidad" a propósito (con rinde 250 aparecería "Convertir a 1 g" y dividiría todo por 250). Costo total $6.953 → precio sugerido $20.860 (antes ~$36.400). Las ventas previas de "Chipa 1/2 kg" no cambian (cada venta guarda su snapshot).
- **Técnica para editar datos reales de forma segura** (usada arriba): script Node **20** (`~/.nvm/versions/node/v20.20.1/bin`, con 18 falla) con el SDK `firebase` del repo vía `createRequire`, login anónimo y **`runTransaction`** sobre el doc (`vitucakes/recetas`): lee, **verifica que el estado actual sea el esperado** (si alguien lo tocó, aborta), cambia solo ese item y escribe atómico con `ignoreUndefinedProperties`. Correr primero en modo prueba (sin `--aplicar`) y después verificar por REST.
- Script de diagnóstico útil (scratchpad de la sesión, no committeado): cruzar `public/precios_sugeridos.json` contra los insumos de Firestore por REST y listar por item "sugiere / descarta por nunca bajar / sin match" + `fuentePrecio` actual. Es lo primero a correr si vuelve a pasar.

### Antes (2026-08-15)

- 🐞🐞🐞 **LA causa real de "no guarda los cambios" (por fin)**: `InsumosPage.handleSubmit` escribía `fuentePrecio: i.fuentePrecio`, y en los insumos que **no tienen** `fuentePrecio` (los que no muestran badge Día/El Granate/A mano, ej. **Huevo**) eso mandaba la clave en **`undefined`**. Firestore **rechaza el documento COMPLETO** si hay un solo `undefined`: `FirebaseError: setDoc() called with invalid data. Unsupported field value: undefined (found in document vitucakes/insumos)`. Resultado: la UI mostraba el cambio (optimista) y unos segundos después **volvía atrás** al llegar el snapshot del servidor con el valor viejo. Por eso fallaba con unos insumos sí y con otros no. Encontrado analizando el **video del user** (Huevo pasaba a 227 u y volvía solo a 66,78) + reproducción en el sitio publicado leyendo la consola. **Fix en 3 capas**: (1) `InsumosPage` ya no escribe la clave si no hay fuente; (2) `firebase.js` con **`ignoreUndefinedProperties: true`** como red de seguridad global (un `undefined` suelto nunca más tumba un guardado entero); (3) `useSharedState.flush` envuelve `setDoc` en **try/catch** — tiraba SINCRÓNICAMENTE con datos inválidos, el `.catch()` no lo agarraba y quedaba "Uncaught" (fallo silencioso), y ahora además **avisa al user con un alert** si una escritura falla.
  - ⚠️ **Lección**: nunca escribir claves con `undefined` a Firestore, y que un fallo de guardado **nunca** sea silencioso.
  - Nota: durante la verificación, el stock de **Huevo quedó en 227 u** (el valor que el user intentaba cargar en su video).
- **Conteo de stock cargado (2026-08-15)**: el user pasó un inventario a mano y se cargaron 20 insumos por "Revisar stock" (Huevo 227 u, Harina 0000 3500, Azúcar impalpable 4500, Chocolate 1000, Fécula de Mandioca 2300, Coco rayado 950, Maicena 2120, Cacao alcalino 994, Nuez 200, Polvo de hornear 400, Lata de durazno 1 u, Chocolinas 1500, Oreos 1180, Vainillas 2 u, Dulce de leche 18000, Manteca 6875, Crema de leche 4500, Queso Crema 1500, Azúcar 18000, Leche 500 ml). Criterios de match acordados con el user: "Coco"→Coco rayado, "Almidón de maíz"→Maicena, "Cacao alcalina"→Cacao alcalino (existe además "Cacao" común, sin tocar), "Crema"→Crema de leche (g). Chocolinas/Oreos van en **gramos** aunque el user cuente paquetes; Lata de durazno y Vainillas en **unidades** (1 lata, 2 paquetes). Antes del conteo había **stock negativo** en Nuez (−626 g) y Leche (−100 ml) — ventas cargadas sin su compra.

### Antes (2026-07-24)

- **Precio fijo por producto** (`receta.precioFijo`) — campo opcional "Precio fijo que cobrás ($)" en el form del producto. Es **solo una anotación**: se muestra chiquito y en gris **debajo** de la card del precio sugerido, con el % de diferencia ("+11% vs sugerido"). **El sugerido (costo × 3) SIEMPRE prevalece**: es el que usan las ventas, Gestión y la comparación con la competencia. Vacío = no se muestra nada.
- 🐞🐞 **BUG GRAVE ARREGLADO — se perdían cambios (la causa REAL de "no guarda")**. `useSharedState` ignoraba el snapshot cuyo JSON coincidía con `lastWrittenJson` (la ÚLTIMA escritura). Con dos escrituras seguidas (ej: guardar stock y enseguida abrir un insumo, que suma `usos`) pasaba esto: llegaba el eco de la escritura VIEJA → como no coincidía con la última, se aplicaba → **la UI y `valueRef` volvían al valor viejo**; después llegaba el eco de la nueva → coincidía con `lastWrittenJson` → se ignoraba, dejando la pantalla en el valor viejo (parece "no se guardó"). Y lo peor: la edición siguiente partía de ese `valueRef` stale y **pisaba el cambio en Firestore**. Reproducido con una simulación de la lógica (scratchpad `sim-echo.mjs`). **Fix**: se eliminó `lastWrittenJson`; ahora se cuentan las escrituras propias sin confirmar (`pending` + `enVuelo`, este último con `.finally()` del `setDoc`) y **mientras haya alguna, los snapshots se ignoran** (lo local manda); cuando se confirman, el siguiente snapshot trae todo. Los cambios de otro dispositivo se siguen reflejando cuando estamos quietos. Verificado en la app real: guardar stock + segunda escritura inmediata → el valor sobrevive en Firestore y en pantalla.

- 🐞 **BUG ARREGLADO — "el stock no se guardaba"**: la ruta `revisar-stock` no estaba en la lista de pantallas que ocultan el `BottomNav` en `App.jsx`. La barra "Guardar cambios" (`fixed bottom-0 z-40`) quedaba **debajo del menú** (mismo `bottom-0`, mismo z, pero el nav se renderiza después) → tocar "Guardar" en el celu en realidad tocaba el 🛒 de Compras y navegaba, sin guardar nada. Diagnosticado con `document.elementFromPoint` sobre el centro del botón (devolvía "🛒"). **Regla para el futuro: toda pantalla interna con botón fijo abajo TIENE que estar en esa lista de exclusión del nav.**
- **Guardado más robusto en mobile** (`useSharedState`): las escrituras se debouncean 350 ms; si la app pasaba a background/se cerraba en esa ventana, el `setDoc` nunca se llamaba y el cambio se perdía (reproducido con reload inmediato). Ahora hay un `flush()` que manda la escritura pendiente al toque, enganchado a **`pagehide`** (iOS Safari) y **`visibilitychange` → hidden**, y al desmontar. Con la cache offline de Firestore, alcanza con que `setDoc` se LLAME: el dato queda en IndexedDB y sincroniza al reabrir.
- **Confirmación visual al guardar stock**: tras "Guardar cambios (N)" la barra muestra **"✓ Guardado (N)"** por 2,5 s.
- **TODO a 2 decimales** (decisión del user): `utils/stock.js` pasó de `round3` a `round2` (se eliminó `round3`) y `fmtCant` muestra hasta 2 decimales; también se redondean a 2 el parser de tickets, la calculadora de paquetes, el merge de fotos y `convertirA1`. La plata ya estaba en 2 (`formatARS`). Excepción justificada: la **fracción** de un sub-producto NO se redondea en el cálculo (1/12 = 0,0833; redondear a 0,08 daría 4% de error en el costo) — se muestra como **porcentaje con 2 decimales** ("8,33% de la receta"). ⚠️ Quedan 7 insumos con 3 decimales de antes (Azúcar 19220.625, etc.); se normalizan solos al próximo movimiento de stock.
- **Tilde "Receta verificada"** — NUEVO (`receta.verificada`). En el detalle del producto hay un toggle grande ("Marcar receta como verificada" ↔ "Receta verificada", verde) para que Vitu confirme, a medida que cocina, que las cantidades de esa receta están bien. En la lista sale un badge ✓ al lado del nombre y el header cuenta "N verificadas ✓" (solo en modo edición). Sirve para ir depurando la precarga con el uso real.

### Antes (2026-07-22)

- **Productos compuestos (un producto puede llevar otros productos)** — NUEVO. Además de insumos, una receta puede incluir **otras recetas ya creadas** como componentes: campo `receta.componentes: [{ recetaId, cantidad }]`, donde `cantidad` = **unidades del sub-producto** (ej: 1 alfajor de una receta que rinde 12). La fracción de la sub-receta = `cantidad / sub.rinde`. Ejemplo: un "Desayuno" que lleva 1 alfajor de "Alfajores de Nuez x12" → cantidad 1, fracción 1/12 ≈ 0,0833.
  - **Costo** (`calcCostoInsumos` en `utils/calc.js`, ahora recursivo con param `recetas` + guarda `_seen` anti-ciclo): el componente suma el **costo de insumos CRUDO** de la sub-receta × fracción — así el 10% de indirectos y el 3x de margen se aplican una sola vez, arriba. `calcCostoReceta`/`calcPrecioVenta` toman `recetas` y hay que pasárselo en TODOS los sitios que muestran precio (RecetasPage, RecetaDetail, VentaEditSheet, App→RecetaDetail); si no se pasa, los componentes se ignoran (cuentan 0).
  - **Stock** (`consumoDeItems` en `utils/stock.js`, ahora baja recursivamente vía `acumularConsumo`): vender un producto compuesto descuenta los insumos de sus sub-productos prorrateados por la fracción (1 alfajor = 1/12 de la nuez/harina de la receta de 12). Anidamiento multinivel OK; ciclos cortados.
  - **UI** (`RecetaEditSheet`, prop `recetas`): sección "Lleva otros productos" con buscador de productos; entrás la cantidad en unidades y muestra la equivalencia ("1 de 12 = 0.0833 de la receta"). El selector excluye la receta misma y las que ya dependen de ella (`contieneA`, evita ciclos al armar). Se puede guardar un producto con solo componentes (sin insumos directos). El desglose de `RecetaDetail` muestra cada componente con 🧩 y su costo prorrateado. `convertirA1` también prorratea los componentes.
  - Verificado con 18 tests (costo/consumo/ciclos/rinde 0/anidamiento) y en el browser creando un "Desayuno" real (borrado después): costo y desglose exactos.
- **Botón "Revisar stock" en Insumos** (`pages/RevisarStockPage.jsx`, ruta `revisar-stock`, solo modo edición) — banner azul 📦 arriba de todo en la lista de Insumos. Abre la vista de reconteo masivo: TODOS los insumos con su stock actual pre-cargado y editable de una; lo que escribís **pisa** el stock (conteo de inventario, no un movimiento), campo vacío = no toca, "0" pone cero. Buscador + filtro "solo los que faltan" + barra "Guardar cambios (N)" que solo cuenta los distintos al actual. Es la vieja `StockInicialPage` (borrada el 2026-07-05) recuperada del historial de git y rebautizada — ahora para reconteos recurrentes, no solo la carga inicial.

## Antes (2026-07-20)

- **Venta GRATIS (regalo)** — tilde "🎁 Venta gratis (regalo)" en el form de venta (`VentaEditSheet`, campo `venta.gratis`): para tortas de la familia, canjes, etc. **Descuenta el stock igual** (el `consumo` no cambia) pero **factura $0** (`total: 0` → no suma en la facturación de Ventas ni en Gestión, automáticamente, porque todo suma `v.total`). Los `items` conservan su `precioUnitario` snapshot como **valor de referencia**: se muestra tachado en el historial, el detalle y Gestión, con badge "🎁 Gratis" en lugar del total. Al editar una venta gratis el tilde viene precargado; destildarlo vuelve a facturar al precio snapshot. Ventas viejas sin el campo = comportamiento normal.

### Antes (2026-07-05)

- **MIGRACIÓN DE CUENTA GITHUB: `patriciovallerino` → `vitucakes` — ✅ COMPLETADA (2026-07-05)**. Cuenta nueva `vitucakes` (mail `pvallerino@gmail.com`). Repo transferido vía API y aceptado; `patriciovallerino` quedó como **colaborador con push** (el `gh` de la máquina de Patricio sigue autenticado ahí, sin re-auth). Verificado post-transferencia: los 4 workflows **activos** (deploy + 3 crons), Pages con `build_type: workflow` y la **URL nueva `https://vitucakes.github.io/vitucakes/` deployando OK** (la vieja murió). Remotes actualizados a `https://github.com/vitucakes/vitucakes.git` y `user.email = pvallerino@gmail.com` en: worktree + repo de Documents (comparten config) y carpeta de Drive. Referencias hardcodeadas actualizadas (REPO_ISSUE_URL de AgregarCompetidoraPage, README, CLAUDE.md, RECONSTRUIR, este archivo). **Vitu: actualizar el marcador/ícono a la URL nueva y re-meter el PIN** (localStorage es por dominio). Los datos no se tocaron (viven en Firebase). **Independencia de la empresa verificada**: repo y Pages en cuenta `vitucakes` (personal), copia del repo + backups de Firestore en el Drive del gmail personal (backup completo de 2026-07-05 confirmado), y el proyecto Firebase con dos Propietarios personales (`patriciovallerino@gmail.com` + `pvallerino@gmail.com`). Lo único atado a la máquina: el launchd del backup semanal (re-armable con RECONSTRUIR/HANDOFF) y el `gh` autenticado como `patriciovallerino` (el repo NO depende de esa cuenta, es solo colaboradora). **Mail primario de `patriciovallerino` cambiado a `pmvallerino@gmail.com` (personal) el 2026-07-05, verificado vía API** — el de Lemon quedó como secundario a propósito (posible SSO/dominio verificado de la org de Lemon; borrarlo recién al dejar la empresa). Con esto el squash ya no filtraría Lemon, pero se sigue mergeando por push directo para que los commits salgan con `pvallerino@gmail.com`.
- **Compra por paquetes + VARIAS fotos** — en cada línea de compra hay campos opcionales **"Paquetes" × "{unidad} por paquete"**: si se llenan ambos, la cantidad se calcula sola (3 × 500 g = 1500 g, mostrada readonly con la cuenta abajo; mismo patrón que la calculadora de precio de `InsumoEditSheet`). El botón de foto ahora acepta **múltiples fotos** (`input multiple`, un solo worker de Tesseract para todas, progreso "foto 1/N") y lo encontrado **se SUMA a las líneas ya cargadas** (mismo insumo → suma cantidades y totales; una línea por paquetes se aplana antes de sumar) — sirve para tickets largos en partes o varios tickets de la misma compra; se puede tocar el botón varias veces.
- **Compra desde una FOTO del ticket (OCR)** — NUEVO. En "Nueva compra" hay un botón "📷 Cargar desde una foto del ticket": elegís/sacás la foto y se pre-cargan las líneas (insumo + cantidad en su unidad + total) para revisar y guardar con el flujo de siempre. **Todo corre en el dispositivo** con Tesseract.js (import dinámico → chunk aparte; la primera vez baja el modelo `spa` de un CDN y queda cacheado; la foto NO se sube a ningún servidor). El parser es `src/utils/ticket.js` (funciones puras, testeables en Node): matchea renglones contra los nombres de insumos (tokens sin stop-words, abreviaturas por prefijo, el nombre más específico gana), parsea tamaños (`1kg`, `500 grs`, `1,5 l`, `x30` para unidad) y los convierte a la unidad del insumo, precios formato AR (incl. miles sin centavos `$12.500`), renglones `2 x precio` (solo al ítem ADYACENTE; con `kg` = pesable), descarta montos negativos (descuentos/promos/anulaciones) y ruido (TOTAL/IVA/pagos — ojo: NO meter en `RUIDO` palabras de productos reales como 'caja' o 'desc'). Renglones con precio no matcheados → `noReconocidos` (se informa el conteo). **Endurecido con un barrido adversarial de 3 agentes** (18 hallazgos, los 5 altos y casi todos los medios corregidos); regresiones en un test de 31 checks (scratchpad de la sesión, no committeado). Residuales aceptados (pre-carga revisada por humano): 'MANTECADO'→Manteca, 'HUEVO DE PASCUA'→Huevo, insumos de un token matchean renglones que contengan la palabra.
- **Al guardar una compra se PREGUNTA si actualizar el costo** — pedido del user: las compras de emergencia (pagadas más caras) no representan el costo real. Si alguna línea tiene precio unitario pagado (total ÷ cantidad) **mayor** al costo actual del insumo, antes de guardar aparece un modal con esas líneas tildadas por default ("$actual → $nuevo el {unidad}"); lo que se destilda se guarda con **`actualizaPrecio: false` en el item** y `aplicarCompraAInsumos` lo respeta: suma stock pero NO toca el precio ni `fuentePrecio`. Sin líneas que suban el costo, se guarda directo sin preguntar. Compras viejas sin el flag = comportamiento de siempre. Al re-editar una compra, el default del tilde respeta lo elegido antes. La regla de oro sigue intacta: el precio NUNCA baja por una compra; ahora subir también es opt-in por línea.
- **Compras y Ventas ahora se pueden EDITAR** (✏️ en cada card, junto al 🗑️). `CompraEditSheet`/`VentaEditSheet` aceptan un prop `compra`/`venta` (null = alta, objeto = edición, mismo patrón que `InsumoEditSheet`). Al guardar una edición **se revierte el efecto viejo en el stock y se aplica el nuevo**: compras → `aplicarDeltasStock(deltasDeCompra(vieja), -1)` + `aplicarCompraAInsumos(nueva)`; ventas → devolver `vieja.consumo` y descontar el consumo nuevo (recalculado con las recetas actuales y guardado en el record). Reglas: el precio de insumos NO se revierte al editar una compra (igual que al borrar) pero la versión nueva puede volver a subirlo (nunca bajarlo); al editar una venta, los productos que ya estaban **conservan su `precioUnitario` snapshot** (no se reprecian a hoy) — solo los agregados toman el precio actual; el aviso "te va a faltar stock" en edición devuelve primero el consumo viejo antes de comparar. La composición está testeada (10 checks con las funciones puras de `utils/stock.js`, incl. borrar-tras-editar = vuelve a la base, y receta cambiada después de la venta).
- **Detalle de venta al tocarla** — en Ventas, tocar una card abre un BottomSheet con el detalle: items con precio unitario y subtotal, total, **"Stock descontado"** (el `consumo` guardado en el record, con nombre/unidad del insumo; borrado → "Insumo borrado") y botones Editar/Borrar. Los ✏️/🗑️ de la card usan `stopPropagation` para no abrir el detalle.
- **Gestión: promedio mensual + % de ganancia** — bajo el resumen del mes hay una card **"Promedio mensual"**: los 3 meses anteriores ÷ 3 (facturado, compras, ganancia promedio) para normalizar el timing compra/venta entre meses. Además se muestra el **% de ganancia sobre lo facturado** (margen) en el mes seleccionado ("= 27% de lo facturado", verde/rojo) y en el promedio ("74% s/ ventas"); si facturado = 0 no se muestra.
- **Módulo de CONTROL DE GESTIÓN** — NUEVO (`pages/GestionPage.jsx` + `utils/gestion.js`, tab 📊 "Gestión" en `BottomNav`, ruta `gestion`, **solo modo edición** como Compras/Ventas). Elegís mes/año (flechas ‹ › + "volver a hoy") y muestra: **Facturado** (suma de `venta.total` del mes), **Compras** (suma de `compra.total`) y **Ganancia** (facturado − comprado, verde/rojo). Abajo, **los 3 meses anteriores** de referencia (el user compra y vende en meses distintos), cada uno con sus 3 valores y un "› ver" que lo selecciona como mes principal. **Tocar cualquier número abre un BottomSheet con el detalle** de los registros que lo forman: ventas (fecha, items, totales), compras (ídem; las sin monto dicen "sin monto"), o ganancia (resumen facturado − compras + ambas listas). Lógica pura en `utils/gestion.js` (`mesKey`, `mesAnterior`, `mesSiguiente`, `nombreMes`, `resumenMes`). Nota: la ganancia es caja simple ventas − compras del mes (no costeo por receta ni devengado).
- **Filtro de fecha con calendario en Compras/Ventas** — al lado del buscador de texto del historial hay un `<input type="date">` (abre el calendario nativo del teléfono) que filtra por día exacto (`fecha === fechaFiltro`), con botón ✕ para limpiar. Se combina (AND) con el buscador de texto.
- **Se quitó el botón "🏷️ Marcar insumos de papelería" de Insumos** — el flag se maneja con el toggle "Es papelería / packaging" del form de cada insumo. `MarcarPapeleriaPage` y su ruta siguen existiendo: se entra desde el aviso de packaging de **Productos** (RecetasPage la sigue usando).
- **Buscadores en Compras y Ventas** — NUEVO. Dos niveles:
  - **Historial**: input de búsqueda en el header de `ComprasPage` y `VentasPage` que filtra las compras/ventas por nombre de insumo/producto de sus líneas o por fecha (`dd/mm/aaaa` o ISO). Solo aparece si hay registros; sin resultados muestra "Sin resultados para …". El resumen de facturación de Ventas NO se filtra (siempre muestra el total real).
  - **Al cargar una compra/venta**: los `<select>` planos (178 insumos / 158 productos) se reemplazaron por **`components/PickerBuscador.jsx`** (nuevo, reutilizable): buscás por nombre, tocás el ítem y colapsa a una fila con botón "Cambiar". Muestra un `detalle` a la derecha (la unidad en insumos, el precio de venta en productos). ⚠️ El picker **excluye lo ya elegido en otra línea** de la misma compra/venta: repetir el mismo insumo en dos líneas rompía la reversión de stock al borrar la compra (`aplicarCompraAInsumos` dedupe por `insumoId` y aplicaba solo la última línea, pero `deltasDeCompra` revertía todas) — ahora no se puede crear ese caso. Nota de layout: el nombre lleva `flex-1` + `min-w-0` para que no colapse letra por letra en pantallas angostas (el lado derecho es `flex-shrink-0`).
- **Stock siempre visible en cada insumo + adiós a "Cargar stock inicial"**. Vitu ya hizo la carga inicial de inventario, así que: (1) el chip 📦 de stock en la lista de Insumos ahora se muestra **siempre** en cada insumo (antes solo si `stock != null`; sin carga o en 0 muestra "Sin stock" en gris); (2) se eliminó el banner azul "📦 Cargá tu stock inicial / Ajustar stock" y la pantalla `StockInicialPage.jsx` con su ruta `cargar-stock` (archivo borrado — está en el historial de git si hiciera falta revivirla). El stock se sigue editando a mano en el form de cada insumo (campo "Stock actual") y se mueve solo con Compras y Ventas.

### Antes (2026-06-15)

- **Buscador en el selector de insumos** (form de producto): en vez del `<select>` plano con 176 insumos, un input que filtra por nombre + lista clicable con la unidad. El insumo elegido alimenta el placeholder de cantidad.
- **Editar el producto desde el detalle** — NUEVO. El form de alta/edición se extrajo a `components/RecetaEditSheet.jsx` (reutilizable). En `RecetaDetail` hay un **✏️ en el header** que abre ese editor inline (nombre, rinde, ingredientes con buscador, descripción) **sin salir del producto**; al guardar te quedás en el detalle. La lista (`RecetasPage`) usa el mismo componente (quedó más liviana, sin el form inline).
- **Resolver matches → tocar el producto abre su detalle** (`onVerProducto`). Además el **"atrás" del detalle recuerda el origen**: vuelve a *Resolver matches* o a la lista según de dónde entraste (estado `detalleOrigen` en `App.jsx`).
- **Confirmar "no lleva packaging"**: en el aviso de productos sin packaging, cada producto tiene botón **"No lleva ✓"** que setea `receta.noLlevaPackaging = true`; `productosSinPackaging` (en `utils/papeleria.js`) excluye esos. Útil para rellenos/medios productos que no se empaquetan.
- **Backup automático semanal de la base a carpeta local** — NUEVO. `scripts/backup-firestore.mjs` (SIN dependencias: lee Firestore por su REST público con `fetch`, mismo formato que exporta la app → se restaura desde "Importar backup") → `backups/vitucakes-backup-AAAA-MM-DD.json` (recetas + insumos + competidoras + compras + ventas; poda a los últimos 12). La carpeta `backups/` está **gitignoreada** (repo público → los datos reales NO se suben). Agendado con **launchd**: `~/Library/LaunchAgents/com.vitucakes.backup.plist`, label `com.vitucakes.backup`, **domingos 12:00**, node vía nvm. **Corre desde la carpeta de Drive** (`~/Library/CloudStorage/GoogleDrive-…/Mi unidad/vitucakes`), así los backups suben a Google Drive = **redundancia fuera de la laptop** (no se pierden las recetas si se rompe la máquina). Disparar a mano: `launchctl kickstart -k gui/$(id -u)/com.vitucakes.backup`. Se quitó el **banner amarillo "Bajá un backup"** de Productos (el contador vivía en localStorage por-dispositivo y ya no aplica con el backup automático); el 💾 del header queda como acceso manual a la página de backup.

### Antes (2026-06-08)

- **Aviso de papelería / packaging** — NUEVO. Marcás qué insumos son packaging (campo `esPapeleria`) en `MarcarPapeleriaPage` (ruta `marcar-papeleria`), pre-tildada por detección de nombre (`utils/papeleria.js`, solo para sugerir); también hay un toggle en el form del insumo. Banner arriba de **Productos** (solo editores): si no marcaste nada pide marcarlo; una vez marcado, **avisa qué productos NO incluyen ningún insumo de papelería en su receta** (lista en un sheet → tocás uno y se abre su edición para agregarle la caja/bandeja). Idea: que el packaging entre en la receta → suma al costo y se descuenta del stock al vender. Decisión del user: se listan SIEMPRE todos los que faltan (sin opción de ocultar). El aviso usa solo `esPapeleria === true` (lo confirmado), nunca la detección por nombre sola.
- **Módulo de Stock: Compras y Ventas** — NUEVO. Cada insumo tiene `stock` (en su unidad), editable a mano en su form (campo "Stock actual", opcional) y visible como chip en la lista de Insumos. Dos pantallas nuevas, **solo en modo edición** (las tabs se ocultan para clientes/viewers):
  - **Compras** (`pages/ComprasPage.jsx` + `components/CompraEditSheet.jsx`): una compra con varias líneas (insumo + cantidad + total opcional). Suma el stock y, si cargás el total y el precio por unidad pagado es MAYOR al actual, actualiza el precio del insumo (`fuentePrecio: 'Compra'`) — **NUNCA lo baja** (regla de oro intacta).
  - **Ventas** (`pages/VentasPage.jsx` + `components/VentaEditSheet.jsx`): elegís productos + cantidad. Descuenta del stock los insumos de cada receta (**1 venta = producto entero × cantidad**), guarda el `precioUnitario` (snapshot del precio de venta) y muestra **facturación** (este mes + histórico). Si el stock quedaría negativo, **avisa pero permite**.
  - Lógica pura en `utils/stock.js` (`consumoDeItems`, `aplicarDeltasStock`, `aplicarCompraAInsumos`, `deltasDeCompra`), con tests. Borrar una compra/venta **revierte** su efecto en el stock (el precio no se revierte). Las ventas guardan su `consumo` exacto para poder revertir aunque la receta cambie después.
  - Firestore: docs nuevos `vitucakes/compras` y `vitucakes/ventas` (vía `useSharedState`). Incluidos en el backup (`seedData.js` + `BackupPage.jsx`, `APP_VERSION` 2.1). ⚠️ Lectura pública en Firestore como todo el resto: la facturación se oculta en la UI sin PIN, pero el doc es legible con el link (candado fuerte = Login con Google, a futuro).
  - **Carga de stock inicial** (`pages/StockInicialPage.jsx`, ruta `cargar-stock`): pantalla de carga masiva con un input por insumo, buscador y filtro "solo los que faltan", y botón "Guardar (N)". Setea el `stock` directo (es un conteo de inventario, NO un movimiento). Punto de entrada: banner "📦 Cargá tu stock inicial" arriba de la lista de Insumos (solo modo edición). Dejar un campo vacío = no toca ese insumo; para poner 0 hay que escribir "0". ⚠️ **Eliminada el 2026-07-05** (la carga inicial ya se hizo; ver "Último estado").
- **Nati's Pastelería sumada al cron de competencia** (PR #37). Ahora hay 5 competidoras.

### Antes (2026-06-01)

- **Scraper de El Granate reescrito para Odoo** (estaba roto desde la migración de plataforma): `update-prices.mjs` + `scrapeGranate.js` portados a `/shop/` + `itemprop=price`, con barrido de candidatos hasta precio válido. **34 insumos, 0 errores.** `precios_sugeridos.json` regenerado. Es la fuente PRINCIPAL de precios de insumos otra vez (Día vuelve a su rol de fallback). PR #33 (mergeado).
- **Día ahora busca TODOS los insumos** (antes 26 curados): `update-precios-dia.mjs` lee los 176 insumos de Firestore (REST) y busca cada uno — OVERRIDES finos para staples + match genérico ("empieza con la palabra principal") para el resto, con retry anti-ECONNRESET. **70 items** (57 curados + 13 auto). El packaging (cajas/bolsas/bandejas/etc.) no lo vende el súper → queda manual. PR aparte.
- Antes (2026-05-31):

- **Migración a Firebase/Firestore** (datos compartidos en la nube) — **PR #23 mergeado y deployado**. Vitu sembró sus datos reales desde su celu: la base tiene `meta.seeded: true`, **176 insumos / 154 recetas**. La app quedó **unificada**: cualquiera que abra el link, desde cualquier dispositivo, ve exactamente lo mismo.
- **Orden por los más usados** (`usos`) en Insumos y Productos, en vez de por recencia — **PR #24 mergeado y deployado**.
- Antes: #15 (competencia), #16 (agregar competidora), #20/#21/#22. #14 (PWA+Vercel) quedó cerrado sin mergear.
- Tareas en curso: **ninguna**.
- **Firebase** (proyecto `vitucakes`): dos **Propietarios personales**, verificado con captura de "Usuarios y permisos" el 2026-07-05 — `patriciovallerino@gmail.com` (creador) y `pvallerino@gmail.com` (agregado ese día). Nada del proyecto depende de cuentas de Lemon.
  - Auth anónima habilitada. Reglas: `/vitucakes/{doc}` → `read: if true; write: if request.auth != null`.
  - PIN de edición: lo conocen Vitu y Patricio (hash SHA-256 en `src/hooks/useEditGate.jsx`).
  - Candado fuerte futuro (si se quiere): Login con Google + allowlist de mails (Vitu y Patricio) en las reglas.
- TODO próximos (sin empezar):
  1. ~~Soportar Empretienda~~ ✅ hecho (PR #27)
  2. ~~Día como 2da fuente de insumos~~ ✅ hecho (PR #28); ~~Día = fallback de El Granate~~ ✅; ~~acotar Delicias~~ ✅
  3. ~~El Granate roto~~ ✅ **arreglado (2026-06-01)**: scraper portado a Odoo, 34 insumos / 0 errores.
  4. Sumar Nati's al cron cuando aparezca su Issue
  5. (opcional) extender el scrape EN VIVO de `AgregarCompetidoraPage` a Empretienda/WooCommerce
- Reglas de workflow agente (lecciones aprendidas):
  - **El user autorizó mergear sin preguntar** (en Vitucakes). Excepción: algo de alto riesgo o que pueda perder datos → avisar primero.
  - ⚠️ **Cómo mergear SIN filtrar el mail (repo público, lección 2026-06-08):** commiteá SIEMPRE con `pvallerino@gmail.com` (hasta 2026-07-05 era `patriciovallerino@gmail.com`; NUNCA el de Lemon). **NO uses `gh pr merge --squash`**: el squash estampa el commit en `main` con el mail PRIMARIO de la cuenta de GitHub autenticada en `gh` (si es `patriciovallerino`, su primario es el de Lemon) y pisa tu config local — "Keep my email private" NO lo evita. **Forma correcta: push directo a `main` con el commit en gmail** → `git commit` (user.email gmail) → `git rebase origin/main` si hace falta → `git push origin <rama>:main` → `git fetch && git reset --hard origin/main`. Podés abrir un PR para registro; GitHub lo marca "merged" al detectar el commit en main. (El 2026-06-08 se reescribió el historial para sacar el mail de Lemon que el squash venía filtrando.)
  - **No mergees antes de pushear todos los commits** — siempre `git push && gh pr merge`.
  - **Verificación de cambios**: hay un dev server vía preview (`launch.json`, puerto 5174) que pega a la base real. Para probar siembra/seed sin ensuciar, sembrá y después limpiá con un script `firebase/firestore` temporal (auth anónima + del docs), y NO te olvides de resetear.
  - **El user trabaja desde una carpeta en Google Drive** (`~/Library/CloudStorage/GoogleDrive-.../Mi unidad/vitucakes`). Hay también una en `~/Documents/General/Personal/vitucakes` que es legacy. Cuidado con confundir las dos.
  - **`node_modules` en Drive ralentiza la sincronización**. Recomendar excluir esa carpeta de Drive sync.

## Carpetas del proyecto en la máquina de Patricio

- **Drive (oficial, en uso)**: `/Users/patriciomartinvallerino/Library/CloudStorage/GoogleDrive-patriciovallerino@gmail.com/Mi unidad/vitucakes`
- **Documents (legacy)**: `/Users/patriciomartinvallerino/Documents/General/Personal/vitucakes`
