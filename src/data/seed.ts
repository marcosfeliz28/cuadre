import type { SQLiteDatabase } from 'expo-sqlite';
import { withSerializedTransaction } from '@/src/data/writeQueue';

type SeedCategory = [string, string, string, string, string, string, string[]];

const personalCategories: SeedCategory[] = [
  ['education', 'expense', 'fixed', 'Universidad y Educación', '🎓', '#4F46E5', ['universidad', 'colegiatura', 'semestre']],
  ['housing', 'expense', 'fixed', 'Vivienda y Servicios', '🏠', '#0284C7', ['alquiler', 'renta', 'luz', 'agua', 'internet']],
  ['subscriptions', 'expense', 'fixed', 'Suscripciones', '📅', '#7C3AED', ['netflix', 'spotify', 'gimnasio', 'seguro']],
  ['delivery', 'expense', 'variable', 'Delivery y Comida', '🍔', '#EA580C', ['uber eats', 'pedidosya', 'delivery', 'comida']],
  ['tips', 'expense', 'variable', 'Propinas', '🤝', '#16A34A', ['propina', 'parqueador', 'mensajero']],
  ['transport', 'expense', 'variable', 'Transporte', '🚗', '#D97706', ['uber', 'gasolina', 'peaje', 'taxi']],
  ['other-expense', 'expense', 'variable', 'Otros gastos', '📦', '#64748B', []],
  ['salary', 'income', 'fixed', 'Salario y Nómina', '💼', '#059669', ['sueldo', 'nomina', 'quincena', 'salario']],
  ['services', 'income', 'variable', 'Freelance y Servicios', '💻', '#0D9488', ['cliente', 'proyecto', 'freelance']],
  ['other-income', 'income', 'variable', 'Otros ingresos', '💰', '#10B981', ['reembolso', 'regalo', 'transferencia recibida']],
];

const businessCategories: SeedCategory[] = [
  ['rent', 'expense', 'fixed', 'Local y Servicios', '🏢', '#4F46E5', ['alquiler', 'luz', 'agua', 'internet']],
  ['payroll', 'expense', 'fixed', 'Nómina', '👥', '#7C3AED', ['nomina', 'sueldo', 'empleado']],
  ['suppliers', 'expense', 'variable', 'Proveedores e Inventario', '📦', '#EA580C', ['proveedor', 'inventario', 'mercancia']],
  ['operations', 'expense', 'variable', 'Gastos operativos', '⚙️', '#D97706', ['combustible', 'mensajeria', 'mantenimiento']],
  ['fees', 'expense', 'variable', 'Comisiones', '🧾', '#DC2626', ['comision', 'plataforma', 'banco']],
  ['other-expense', 'expense', 'variable', 'Otros gastos', '📁', '#64748B', []],
  ['sales', 'income', 'variable', 'Ventas', '🛍️', '#059669', ['venta', 'factura', 'pedido']],
  ['settlements', 'income', 'variable', 'Liquidaciones de plataformas', '🚚', '#0D9488', ['pedidosya', 'uber eats', 'liquidacion']],
  ['services', 'income', 'fixed', 'Servicios recurrentes', '🤝', '#0284C7', ['mensualidad', 'contrato', 'servicio']],
  ['other-income', 'income', 'variable', 'Otros ingresos', '💰', '#10B981', ['otro ingreso']],
];

export async function seedInitialData(db: SQLiteDatabase): Promise<void> {
  const now = new Date().toISOString();
  await withSerializedTransaction(db, async () => {
    await db.runAsync('INSERT OR IGNORE INTO ledgers (id, name, created_at) VALUES (?, ?, ?)', 'personal', 'Personal', now);
    await db.runAsync('INSERT OR IGNORE INTO ledgers (id, name, created_at) VALUES (?, ?, ?)', 'business', 'Negocio', now);
    for (const ledgerId of ['personal', 'business']) {
      const templates = ledgerId === 'personal' ? personalCategories : businessCategories;
      for (const [suffix, flow, kind, name, icon, color, keywords] of templates) {
        await db.runAsync(
          `INSERT OR IGNORE INTO categories
            (id, ledger_id, flow, kind, name, icon, color, keywords_json, is_archived)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`,
          `${ledgerId}-${suffix}`,
          ledgerId,
          flow,
          kind,
          name,
          icon,
          color,
          JSON.stringify(keywords),
        );
      }
    }
  });
}

