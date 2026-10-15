import { getLocales } from 'expo-localization';
import { I18n } from 'i18n-js';

const esDO = {
  nav: { movements: 'Movimientos', settings: 'Ajustes', back: 'Atrás' },
  common: { close: 'Cerrar', cancel: 'Cancelar', edit: 'Editar', remove: 'Eliminar', restore: 'Restaurar', archive: 'Archivar' },
  home: {
    loading: 'Abriendo tu cuadre cifrado…', tagline: 'Tus cuentas claras', expenses: 'Gastos', income: 'Ingresos', balance: 'Balance',
    fixedExpenses: 'Fijos', variableExpenses: 'Variables', fixedIncome: 'Ingresos fijos', variableIncome: 'Ingresos variables',
    expenseDistribution: 'Distribución de gastos', incomeDistribution: 'Distribución de ingresos', dopHelp: 'Todos los valores consolidados están expresados en DOP.',
    movements: '%{count} movimientos', consolidated: 'Consolidado en DOP', net: 'Neto', fixedCosts: 'Gastos fijos', variableCosts: 'Gastos variables', netFlow: 'Flujo neto',
    ledgerOnly: 'El balance corresponde únicamente al libro %{name}.', movement: 'Movimiento', total: 'Total', monthTotal: 'Total del mes %{amount}',
  },
  transaction: {
    edit: 'Editar movimiento', newExpense: 'Nuevo gasto', newIncome: 'Nuevo ingreso', amount: 'Monto', currency: 'Moneda', rate: 'Tasa DOP por USD',
    ratePlaceholder: 'Escribe la tasa usada', date: 'Fecha', datePlaceholder: 'AAAA-MM-DD', category: 'Categoría', description: 'Descripción', optional: 'Opcional',
    refund: 'Es un reembolso', refundHelp: 'Restará del total sin guardar un monto negativo.', saving: 'Guardando…', save: 'Guardar movimiento', review: 'Revisa el movimiento', saveFailed: 'No se pudo guardar',
  },
  category: {
    missing: 'Categoría no encontrada', deleteTitle: 'Eliminar movimiento', deleteMessage: 'Se ocultará del balance y podrás deshacerlo ahora.', deleted: 'Movimiento eliminado', undoQuestion: '¿Deseas recuperarlo?', undo: 'Deshacer',
    empty: 'Todavía no hay movimientos', emptyHelp: 'Agrega el primero para este mes.', equivalent: 'Equivale a %{amount}', noDescription: 'Sin descripción', refund: 'Reembolso',
  },
  security: {
    prompt: 'Desbloquear Cuadre', deviceFallback: 'Usar código del dispositivo', setupFirst: 'Configura Face ID, huella o código del dispositivo primero.', authFailed: 'No se pudo confirmar tu identidad.', locked: 'Cuadre está bloqueado', protected: 'Tus datos permanecen cifrados en este dispositivo.', unlock: 'Desbloquear', stateError: 'No se pudo verificar el estado de seguridad. Cuadre seguirá cerrado para proteger tus datos.', retry: 'Volver a comprobar',
  },
  settings: {
    security: 'Seguridad', lock: 'Bloquear al salir de Cuadre', lockHelp: 'Usa Face ID, huella o el código seguro del dispositivo.', testUnlock: 'Probar desbloqueo', encryptionHelp: 'La base local usa SQLCipher y su clave se guarda en el almacén seguro del dispositivo.',
    lockUnchanged: 'No se cambió el bloqueo', verifyFailed: 'No se pudo verificar', categories: 'Categorías · %{ledger}', categoryName: 'Nombre de la categoría', icon: 'Ícono', expense: 'Gasto', income: 'Ingreso', fixed: 'Fija', variable: 'Variable', keywords: 'Palabras clave, separadas por comas', creating: 'Creando…', create: 'Crear categoría', categoryFailed: 'No se creó la categoría', retry: 'Intenta de nuevo',
    currencyPrivacy: 'Moneda y privacidad', currencyRegion: 'Moneda base: DOP · Región: República Dominicana', privacy: 'La tasa USD/DOP se introduce manualmente. Cuadre no envía movimientos ni descripciones a servidores.', state: 'Estado del producto', schema: 'Esquema de datos v3 · Identificador provisional com.marcosfeliz.cuadre', publisher: 'Debe confirmarse el publicador antes del primer build firmado de tienda.',
  },
  error: { title: 'Cuadre no puede abrir tus datos', protection: 'La aplicación se detuvo para evitar guardar información sin protección.' },
};

const i18n = new I18n({ 'es-DO': esDO, es: esDO });
i18n.defaultLocale = 'es-DO';
i18n.locale = getLocales()[0]?.languageTag ?? 'es-DO';
i18n.enableFallback = true;

export function t(scope: string, options?: Record<string, string | number>): string {
  return i18n.t(scope, options);
}
