import { useEffect, useState } from "react";
import { usePuede } from "../../core/hooks/usePuede";
import MainLayout from "../../core/layout/MainLayout";
import { api } from "../../core/api/api";
import CreateBankModal from "./CreateBankModal";
import { useCompanyStore } from "../../core/store/useCompanyStore";
import { pesosOGuion } from "../../core/utils/dinero";
import { useConfirm } from "../../core/components/confirmContext";
import { FilaTitulo } from '../../core/layout/marco';
import { Link } from 'react-router-dom';
import { Panel, Renglon, Tablero } from '../../core/layout/relleno';

interface BankAccount {
  id: string;
  branchId: string;
  name: string;
  accountNumber: string;
  bank: string;
  initialBalance: number;
  balance: number;
  currency: string;
  type: "EFECTIVO" | "BANCO" | "CAJA";
  isActive: boolean;
}

interface Branch {
  id: string;
  name: string;
}

interface Reciente { id: string; accountId: string; type: string; category: string; concept: string; amount: number; createdAt: string }
const ultimos = (datos: unknown): Reciente[] => {
  const lista = (Array.isArray(datos) ? datos : (datos as { data?: unknown })?.data) as Reciente[] | undefined;
  return Array.isArray(lista) ? [...lista].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 20) : [];
};
const fechaCorta = (iso: string) => new Date(iso).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' });
const totalesPorMoneda = (cuentas: BankAccount[]): Array<[string, number]> =>
  [...cuentas.reduce((m, c) => m.set(c.currency || 'MXN', (m.get(c.currency || 'MXN') ?? 0) + (Number(c.balance) || 0)), new Map<string, number>())];

export default function BanksPage() {
  const puedeEditarBancos = usePuede('bancos', 'editar');
  const puedeEliminarBancos = usePuede('bancos', 'eliminar');
  const puedeCrearBancos = usePuede('bancos', 'crear');
  const confirmar = useConfirm();
  const { activeBranch, activeCompany } = useCompanyStore();
  const [banks, setBanks] = useState<BankAccount[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recientes, setRecientes] = useState<Reciente[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedBankAccount, setSelectedBankAccount] = useState<BankAccount | null>(null);

  useEffect(() => {
    loadBanks();
    loadBranches();
    api.get("/movements").then((r) => setRecientes(ultimos(r.data))).catch(() => setRecientes([]));
  }, [activeBranch?.id, activeCompany?.id]);

  async function loadBanks() {
    try {
      setLoading(true);
      setError("");
      const response = await api.get("/banks");
      setBanks(Array.isArray(response.data) ? response.data : []);
    } catch (err: any) {
      setError(err.response?.data?.message || "No fue posible cargar cuentas bancarias");
    } finally {
      setLoading(false);
    }
  }

  async function loadBranches() {
    try {
      const response = await api.get("/branches");
      setBranches(Array.isArray(response.data) ? response.data : []);
    } catch {
      setBranches([]);
    }
  }

  function getBranchName(branchId: string): string {
    const branch = branches.find((b) => b.id === branchId);
    return branch?.name || branchId;
  }

  async function deleteBank(id: string) {
    const cuenta = banks.find((b) => b.id === id);
    const si = await confirmar({ titulo: 'Eliminar cuenta', mensaje: `Se eliminará la cuenta «${cuenta?.name || cuenta?.accountNumber || 'sin nombre'}».`, consecuencia: 'No se podrá deshacer.', textoConfirmar: 'Eliminar', destructiva: true });
    if (!si) return;
    try {
      setError("");
      await api.delete(`/banks/${id}`);
      loadBanks();
    } catch (err: any) {
      setError(err.response?.data?.message || "No fue posible eliminar la cuenta");
    }
  }

  function handleEditBankAccount(account: BankAccount) {
    setSelectedBankAccount(account);
    setModalOpen(true);
  }

  function handleCreateBankAccount() {
    setSelectedBankAccount(null);
    setModalOpen(true);
  }

  function handleCloseModal() {
    setModalOpen(false);
    setSelectedBankAccount(null);
  }

  return (
    <MainLayout>
      <CreateBankModal 
        open={modalOpen} 
        onClose={handleCloseModal} 
        onCreated={loadBanks} 
        bankAccount={selectedBankAccount}
      />
      {!activeCompany ? (
        <div style={{ padding: '24px', backgroundColor: '#161616', border: '1px solid #2D2D2D', borderRadius: '8px', color: '#D9A441', textAlign: 'center' }}>
          Selecciona una empresa para ver los datos
        </div>
      ) : (
        <div className="pagina-llena p-6 space-y-6">
        <FilaTitulo className="flex items-center justify-between gap-4" titulo={(
          <div>
            <h2 className="text-3xl font-bold">Bancos</h2>
            <p className="text-slate-400">Cuentas bancarias por sucursal</p>
          </div>
        )}>
          {puedeCrearBancos && <button onClick={handleCreateBankAccount} className="rounded-lg bg-blue-600 px-4 py-2 font-medium text-white hover:bg-blue-700">
            + Nueva Cuenta
          </button>}
        </FilaTitulo>
        {error && <div className="rounded-xl border border-red-700 bg-red-900/30 p-4 text-red-300">{error}</div>}
        <Tablero lateral={<>
          <Panel titulo="Resumen">
            <Renglon etiqueta="Cuentas" valor={banks.length} />
            <Renglon etiqueta="Activas" valor={banks.filter((b) => b.isActive).length} />
            {totalesPorMoneda(banks).map(([moneda, total]) => <Renglon key={moneda} etiqueta={`Saldo actual (${moneda})`} valor={pesosOGuion(total)} />)}
          </Panel>
          <Panel titulo="Últimos movimientos" crece accion={<Link to="/movements" className="text-xs underline text-content-2">Ver todos</Link>}>
            {recientes.length === 0 ? <p className="py-3 text-xs text-content-2">Todavía no hay movimientos.</p> : recientes.map((m) => (
              <Renglon key={m.id} etiqueta={m.concept || m.category} nota={`${fechaCorta(m.createdAt)} · ${banks.find((b) => b.id === m.accountId)?.name ?? 'Otra cuenta'}`}
                valor={`${m.type === 'EXPENSE' ? '−' : '+'}${pesosOGuion(m.amount)}`} />
            ))}
          </Panel>
          <Panel titulo="Accesos">
            <Link to="/transfers" className="block py-1 text-xs underline text-content-1">Transferencias entre cuentas</Link>
            <Link to="/reconciliation" className="block py-1 text-xs underline text-content-1">Conciliación bancaria</Link>
          </Panel>
        </>}>
          <Panel titulo="Cuentas" crece>
            {loading ? <p className="py-3 text-sm">Cargando cuentas...</p> : banks.length === 0 ? <p className="py-3 text-sm">No existen cuentas registradas</p> : (
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-content-2">
                  <tr>{['Cuenta', 'Sucursal', 'Tipo', 'Saldo inicial', 'Saldo actual', 'Estado', ''].map((h) => <th key={h} scope="col" className="px-2 py-2 font-medium">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {banks.map((account) => (
                    <tr key={account.id} className="border-t border-line">
                      <td className="px-2 py-2"><span className="block font-semibold">{account.name}</span><span className="text-xs text-content-2">{account.bank} · {account.accountNumber}</span></td>
                      <td className="px-2 py-2">{getBranchName(account.branchId)}</td>
                      <td className="px-2 py-2">{account.type || '—'} · {account.currency || '—'}</td>
                      <td className="px-2 py-2 tabular-nums">{pesosOGuion(account.initialBalance)}</td>
                      <td className="px-2 py-2 font-semibold tabular-nums">{pesosOGuion(account.balance)}</td>
                      <td className="px-2 py-2">{account.isActive ? 'Activa' : 'Inactiva'}</td>
                      <td className="px-2 py-2">
                        <div className="flex justify-end gap-2">
                          {puedeEditarBancos && <button onClick={() => handleEditBankAccount(account)} className="rounded-lg bg-slate-700 px-3 py-1 text-xs text-white hover:bg-slate-600">Editar</button>}
                          {puedeEliminarBancos && <button onClick={() => deleteBank(account.id)} className="rounded-lg bg-red-600 px-3 py-1 text-xs text-white hover:bg-red-700">Eliminar</button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Panel>
        </Tablero>
</div>
      )}
    </MainLayout>
  );
}
