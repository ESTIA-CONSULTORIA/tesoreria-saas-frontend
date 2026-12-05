import { useState } from 'react';
import MainLayout from '../../core/layout/MainLayout';
import { Boton } from '../../core/components/Boton';
import { Dato, Encabezado, EstadoVacio, Panel, Pestanas } from '../../core/components/base';

// Catálogo de componentes del diseño nuevo, para revisarlos juntos. Datos de muestra: no consulta nada.
const FILAS = Array.from({ length: 30 }, (_, i) => ({ folio: `V-${1000 + i}`, quien: i % 2 ? 'Caja 1' : 'Mesas', total: 120 + i * 17 }));

export default function CatalogoPage() {
  const [tab, setTab] = useState('datos');
  return (
    <MainLayout>
      <div className="flex h-full min-h-0 flex-col p-5">
        <Encabezado titulo="Catálogo de componentes" detalle="Muestra del diseño nuevo con datos de ejemplo."
          acciones={<><Boton variante="principal" confirma={false}>Acción principal</Boton><Boton variante="secundario">Secundaria</Boton><Boton variante="peligro" confirma={false}>Peligro</Boton></>} />
        <Pestanas etiqueta="Secciones del catálogo" activa={tab} alElegir={setTab} opciones={[['datos', 'Datos y tabla'], ['vacio', 'Estado vacío']]} />
        {tab === 'datos' ? (
          <div className="grid min-h-0 flex-1 grid-cols-12 gap-5 pt-4">
            <div className="col-span-4 flex flex-col gap-5"><Dato titulo="Ventas netas" valor="$12,480" apoyo="86 tickets" /><Dato titulo="Propinas" valor="$1,020" /><Dato titulo="Costo de insumos" valor="31.4 %" apoyo="Costo $3,918" /></div>
            <Panel titulo="Tabla con encabezado fijo" className="col-span-8">
              <div className="tabla-fija"><table><thead><tr><th>Folio</th><th>Origen</th><th>Total</th></tr></thead><tbody>{FILAS.map((f) => <tr key={f.folio}><td>{f.folio}</td><td>{f.quien}</td><td className="tabular-nums">${f.total}.00</td></tr>)}</tbody></table></div>
            </Panel>
          </div>
        ) : (
          <div className="pt-4"><EstadoVacio titulo="Todavía no hay compras" ayuda="Registra la primera para ver aquí su historial." accion={<Boton variante="secundario" onClick={() => setTab('datos')}>Ver un ejemplo</Boton>} /></div>
        )}
      </div>
    </MainLayout>
  );
}
