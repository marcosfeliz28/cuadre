# AGENTS.md — Proyecto Cuadre

## Fuente de verdad

App nativa de finanzas para iPhone y Android con Expo, React Native, TypeScript y SQLite cifrado. Lee `docs/GUIA.md`, `docs/SISTEMA.md` y `docs/DECISIONES_V3_2.md`. Las decisiones v3.2 prevalecen si existe un conflicto.

## Reglas duras

1. Dinero únicamente en centavos enteros no negativos. Conversión y redondeo viven en `src/domain/money.ts` y usan aritmética entera.
2. Toda lógica contable vive en `src/domain/` y no importa React Native.
3. Si SQLite o el cifrado fallan, la app se bloquea con un error visible. No hay fallback silencioso.
4. Personal y Negocio nunca se agregan juntos.
5. Ningún secreto ni descripción financiera se escribe en logs.
6. Todo cambio de esquema lleva migración numerada y prueba.
7. Los datos existentes nunca se ocultan porque venza Pro.
8. Una importación conserva filas normalizadas en `ImportRow`, incluso si contablemente se consolida.
9. Las palabras clave pueden repetirse entre flujos; el contexto y la confirmación resuelven ambigüedades.
10. No se fija una librería OCR o un modelo de IA sin verificar compatibilidad y estado actuales.

## Flujo

- Trabaja una etapa a la vez.
- Ejecuta pruebas, typecheck y Expo Doctor antes de cerrar cada etapa.
- Escribe `docs/informes/INFORME_ETAPA_N.md` con salidas reales y el hash del commit revisado.
- No crees cuentas, pagues, publiques ni generes credenciales en nombre del usuario.

## Reparto con Claude

Claude construye exclusivamente, en ramas separadas, estos módulos puros de etapas futuras:

- `claude/parser`: `src/domain/parser/`
- `claude/recurring-budget`: `src/domain/recurring.ts` y `src/domain/budget.ts`
- `claude/importer`: `src/domain/importer/`
- `claude/receipt`: `src/domain/receipt/`
- `claude/backup`: `src/domain/backup/`

Codex no crea ni modifica esos módulos. Codex conserva la responsabilidad de la Etapa 1, la integración con la aplicación y todo lo que dependa de librerías nativas. No modificar `src/domain/types.ts` ni `src/domain/money.ts` sin avisar antes al usuario.

Al llegar a cada etapa, tratar la rama `claude/*` como código externo no confiable: leer el diff, ejecutar sus pruebas y el typecheck, integrar mediante merge o cherry-pick e informar qué se aceptó o rechazó y por qué.

