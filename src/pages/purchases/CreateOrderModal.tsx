import { hoyYmd } from '../../core/utils/tiempo';
import { createPortal } from "react-dom";
import { usePilaEscape } from "../../core/components/usePilaEscape";
import { useState, useEffect } from "react";
import { api } from "../../core/api/api";
import InsumoSearchModal from "./InsumoSearchModal";

interface Props {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
  suppliers: any[];
}

interface Insumo {
  id: string;
  codigo: string;
  nombre: string;
  presentacion: string;
  unidadMedida: string;
  costoUnitario: number;
}

export default function CreateOrderModal({ open, onClose, onCreated, suppliers }: Props) {
  const [formData, setFormData] = useState({
    supplierId: "",
    fecha: hoyYmd(),
    fechaEntregaEsperada: "",
    notas: "",
    incluirIVA: true,
  });
  const [items, setItems] = useState<any[]>([{ 
    insumoId: "", 
    codigo: "", 
    nombre: "", 
    presentacion: "", 
    cantidad: 1, 
    costoUnitario: 0, 
    ivaPercent: 16 
  }]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [insumoSearchResults, setInsumoSearchResults] = useState<Insumo[]>([]);
  const [searchIndex, setSearchIndex] = useState<number | null>(null);
  const [insumoSearchModalOpen, setInsumoSearchModalOpen] = useState(false);
  const [activeItemIndex, setActiveItemIndex] = useState<number | null>(null);

  useEffect(() => {
    if (open) {
      setFormData({
        supplierId: "",
        fecha: hoyYmd(),
        fechaEntregaEsperada: "",
        notas: "",
        incluirIVA: true,
      });
      setItems([{ 
        insumoId: "", 
        codigo: "", 
        nombre: "", 
        presentacion: "", 
        cantidad: 1, 
        costoUnitario: 0, 
        ivaPercent: 16 
      }]);
      setInsumoSearchResults([]);
      setSearchIndex(null);
    }
  }, [open]);

  async function searchInsumos(query: string, index: number) {
    if (query.length < 2) {
      setInsumoSearchResults([]);
      return;
    }
    try {
      const response = await api.get("/costs/insumos/search", { params: { search: query, limit: 10 } });
      setInsumoSearchResults(response.data || []);
      setSearchIndex(index);
    } catch {
      setInsumoSearchResults([]);
    }
  }

  function selectInsumo(insumo: Insumo, index: number) {
    const newItems = [...items];
    newItems[index] = {
      ...newItems[index],
      insumoId: insumo.id,
      codigo: insumo.codigo,
      nombre: insumo.nombre,
      presentacion: insumo.presentacion,
      costoUnitario: Number(insumo.costoUnitario),
    };
    setItems(newItems);
    setInsumoSearchResults([]);
    setSearchIndex(null);
  }

  function openInsumoSearchModal(index: number) {
    setActiveItemIndex(index);
    setInsumoSearchModalOpen(true);
  }

  function handleInsumoSelect(insumo: Insumo) {
    if (activeItemIndex !== null) {
      selectInsumo(insumo, activeItemIndex);
    }
  }

  function addItem() {
    setItems([...items, { 
      insumoId: "", 
      codigo: "", 
      nombre: "", 
      presentacion: "", 
      cantidad: 1, 
      costoUnitario: 0, 
      ivaPercent: 16 
    }]);
  }

  function removeItem(index: number) {
    if (items.length > 1) {
      setItems(items.filter((_, i) => i !== index));
    }
  }

  function updateItem(index: number, field: string, value: any) {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], [field]: value };
    setItems(newItems);
  }

  function getItemSubtotal(item: any) {
    return item.cantidad * item.costoUnitario;
  }

  function getItemIVA(item: any) {
    return getItemSubtotal(item) * (item.ivaPercent / 100);
  }

  function getItemTotal(item: any) {
    return getItemSubtotal(item) + getItemIVA(item);
  }

  function getSubtotal() {
    return items.reduce((sum, item) => sum + getItemSubtotal(item), 0);
  }

  function getIVA() {
    return items.reduce((sum, item) => sum + getItemIVA(item), 0);
  }

  function getTotal() {
    return getSubtotal() + getIVA();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    try {
      setLoading(true);
      setError("");

      const itemsWithSubtotal = items.map((item) => ({
        insumoId: item.insumoId,
        codigo: item.codigo,
        descripcion: item.nombre,
        presentacion: item.presentacion,
        cantidad: item.cantidad,
        precioUnitario: item.costoUnitario,
        ivaPercent: item.ivaPercent,
        subtotal: getItemSubtotal(item),
        iva: getItemIVA(item),
        total: getItemTotal(item),
      }));

      const orderData = {
        ...formData,
        items: itemsWithSubtotal,
        subtotal: getSubtotal(),
        impuestos: getIVA(),
        total: getTotal(),
        status: "BORRADOR",
        numero: `OC-${Date.now()}`,
      };

      await api.post("/purchases/orders", orderData);
      onCreated();
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || "No fue posible crear la orden de compra");
    } finally {
      setLoading(false);
    }
  }

  usePilaEscape(onClose, open);

  if (!open) return null;

  return createPortal(
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4">
      <div className="ventana-compacta w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header - flex-shrink-0 */}
        <div className="flex-shrink-0 p-6 border-b border-slate-800">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-2xl font-bold text-white">Nueva Orden de Compra</h3>
              <p className="text-sm text-slate-400">Completa los datos de la orden</p>
            </div>
            <button
              onClick={onClose}
              className="rounded-lg bg-slate-800 px-3 py-2 text-sm text-white hover:bg-slate-700"
            >
              Cerrar
            </button>
          </div>
        </div>

        {/* Body - flex-1 overflow-y-auto */}
        <div className="flex-1 overflow-y-auto p-6">
          {error && (
            <div className="mb-4 rounded-xl border border-red-700 bg-red-900/30 p-4 text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 grid-cols-1 md:grid-cols-2">
            <div>
              <label className="block text-sm text-slate-400 mb-1">Proveedor *</label>
              <select
                value={formData.supplierId}
                onChange={(e) => setFormData({ ...formData, supplierId: e.target.value })}
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-800 p-2 text-white outline-none focus:border-blue-500"
              >
                <option value="">Seleccionar proveedor</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>{s.nombre}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm text-slate-400 mb-1">Fecha</label>
              <input
                type="date"
                value={formData.fecha}
                onChange={(e) => setFormData({ ...formData, fecha: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 p-2 text-white outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm text-slate-400 mb-1">Fecha entrega esperada</label>
              <input
                type="date"
                value={formData.fechaEntregaEsperada}
                onChange={(e) => setFormData({ ...formData, fechaEntregaEsperada: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 p-2 text-white outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="incluirIVA"
                checked={formData.incluirIVA}
                onChange={(e) => setFormData({ ...formData, incluirIVA: e.target.checked })}
                className="rounded border-slate-700 bg-slate-800"
              />
              <label htmlFor="incluirIVA" className="text-sm text-slate-400">
                Incluir IVA (16%)
              </label>
            </div>
          </div>

          <div>
            <label className="block text-sm text-slate-400 mb-1">Notas</label>
            <textarea
              value={formData.notas}
              onChange={(e) => setFormData({ ...formData, notas: e.target.value })}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 p-2 text-white outline-none focus:border-blue-500"
              rows={2}
            />
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <h4 className="text-lg font-semibold text-white">Artículos</h4>
              <button
                type="button"
                onClick={addItem}
                className="rounded-lg bg-blue-600 px-3 py-1 text-sm text-white hover:bg-blue-700"
              >
                + Agregar Insumo
              </button>
            </div>

            <div>
              <table className="w-full table-fixed text-sm">
                <thead className="text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="p-1 w-8">#</th>
                    <th className="p-1 w-16">Cód</th>
                    <th className="p-1">Insumo</th>
                    <th className="p-1 w-20">Pres</th>
                    <th className="p-1 w-16">Cant</th>
                    <th className="p-1 w-16">Costo</th>
                    <th className="p-1 w-12">IVA</th>
                    <th className="p-1 w-16">Sub</th>
                    <th className="p-1 w-8"></th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item, index) => (
                    <tr key={index} className="border-t border-slate-800">
                      <td className="p-1 text-center">{index + 1}</td>
                      <td className="p-1">
                        <input
                          type="text"
                          value={item.codigo}
                          readOnly
                          className="w-full rounded border border-slate-700 bg-slate-700 p-1 text-white text-xs"
                        />
                      </td>
                      <td className="p-1">
                        <div className="flex gap-1">
                          <input
                            type="text"
                            value={item.nombre}
                            readOnly
                            placeholder="Seleccionar..."
                            className="flex-1 rounded border border-slate-700 bg-slate-700 p-1 text-white text-xs"
                            onClick={() => openInsumoSearchModal(index)}
                          />
                          <button
                            type="button"
                            onClick={() => openInsumoSearchModal(index)}
                            className="rounded bg-blue-600 px-1 py-1 text-xs text-white hover:bg-blue-700"
                          >
                            🔍
                          </button>
                        </div>
                      </td>
                      <td className="p-1">
                        <input
                          type="text"
                          value={item.presentacion}
                          readOnly
                          className="w-full rounded border border-slate-700 bg-slate-700 p-1 text-white text-xs"
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={item.cantidad}
                          onChange={(e) => updateItem(index, "cantidad", Number(e.target.value))}
                          className="w-full rounded border border-slate-700 bg-slate-700 p-1 text-white text-xs outline-none focus:border-blue-500"
                        />
                      </td>
                      <td className="p-1">
                        <input
                          type="number"
                          value={item.costoUnitario}
                          onChange={(e) => updateItem(index, "costoUnitario", Number(e.target.value))}
                          className="w-full rounded border border-slate-700 bg-slate-700 p-1 text-white text-xs outline-none focus:border-blue-500"
                        />
                      </td>
                      <td className="p-1">
                        <select
                          value={item.ivaPercent}
                          onChange={(e) => updateItem(index, "ivaPercent", Number(e.target.value))}
                          className="w-full rounded border border-slate-700 bg-slate-700 p-1 text-white text-xs outline-none focus:border-blue-500"
                        >
                          <option value={0}>0%</option>
                          <option value={8}>8%</option>
                          <option value={16}>16%</option>
                        </select>
                      </td>
                      <td className="p-1 text-right text-white">{getItemSubtotal(item).toFixed(2)}</td>
                      <td className="p-1 text-center">
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeItem(index)}
                            className="rounded bg-red-600 px-2 py-1 text-white hover:bg-red-700 text-xs"
                          >
                            ✕
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-4">
            <div className="flex justify-between text-sm">
              <span className="text-slate-400">Subtotal:</span>
              <span className="text-white">{getSubtotal().toFixed(2)}</span>
            </div>
            {formData.incluirIVA && (
              <div className="flex justify-between text-sm">
                <span className="text-slate-400">IVA (16%):</span>
                <span className="text-white">{getIVA().toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-bold mt-2">
              <span className="text-white">Total:</span>
              <span className="text-white">{getTotal().toFixed(2)}</span>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-40"
            >
              {loading ? "Guardando..." : "Crear OC"}
            </button>
          </div>
        </form>
        </div>

        {/* Footer - flex-shrink-0 */}
        <div className="flex-shrink-0 p-4 border-t border-slate-800 text-center text-xs text-slate-500">
          ESC para cerrar
        </div>
      </div>

      <InsumoSearchModal
        open={insumoSearchModalOpen}
        onClose={() => setInsumoSearchModalOpen(false)}
        onSelect={handleInsumoSelect}
      />
    </div>,
    document.body,
  );
}
