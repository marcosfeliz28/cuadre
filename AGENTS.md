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

## Revisión obligatoria de ramas claude/*

- Toda rama `claude/*` pasa la revisión independiente completa de ChatGPT nube; el autor no exime de comprobaciones.
- La entrega debe identificar el SHA exacto de cabecera y el SHA de base, aportar el diff completo y los comandos con su salida real de pruebas/checks relevantes para esa versión.
- Si falta evidencia, la rama permanece no aprobada y el revisor identifica exactamente qué falta. No basta afirmar que las pruebas pasaron.
- Una aprobación corresponde únicamente a la versión revisada. Un cambio posterior requiere nueva revisión.
- Se aplican los mismos controles de dinero, persistencia, libros, seguridad, pruebas y alcance que a las ramas del constructor.
- Las revisiones de ramas se guardan en la rama predeterminada, bajo `docs/revisiones/ramas/`, para no modificar la cabecera de la rama revisada.
