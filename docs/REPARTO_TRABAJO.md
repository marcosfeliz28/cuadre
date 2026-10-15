# Reparto de trabajo: Codex, ChatGPT Nube y Claude

Vigente desde el 15 de octubre de 2026.

## Claude

Trabaja solo en módulos puros de dominio de etapas futuras y en ramas separadas:

| Rama | Rutas reservadas | Etapa |
|---|---|---|
| `claude/parser` | `src/domain/parser/` | 2 |
| `claude/recurring-budget` | `src/domain/recurring.ts`, `src/domain/budget.ts` | 2 |
| `claude/importer` | `src/domain/importer/` | 3 |
| `claude/receipt` | `src/domain/receipt/` | 4 |
| `claude/backup` | `src/domain/backup/` | 5 |

Claude no toca archivos existentes. Sus ramas se consideran aportes externos hasta completar revisión, pruebas y typecheck.

## Codex

Completa la Etapa 1, integra los módulos aceptados y construye todo lo dependiente de librerías nativas: SQLite y repositorios, cifrado real, archivos, OCR, voz, notificaciones, interfaz, i18n y builds EAS.

`src/domain/types.ts` y `src/domain/money.ts` son contratos compartidos. Codex no los modifica sin avisar previamente a Marcos.

## ChatGPT Nube

Actúa como revisor independiente por etapa. Recibe el informe y la evidencia del commit; no implementa la aplicación.

## Integración obligatoria

1. Leer el diff completo de la rama `claude/*` correspondiente.
2. Ejecutar sus pruebas y el typecheck antes de integrar.
3. Integrar mediante merge o cherry-pick, sin copiar a ciegas.
4. Inyectar las capacidades nativas en los puntos documentados por el módulo.
5. Registrar en el informe de etapa lo aceptado y rechazado, con motivo.
