# Sistema de trabajo: ChatGPT nube + ChatGPT en la PC (Codex) para construir Cuadre

## 1. Quién hace qué

| Rol | Quién | Hace | NO hace |
|---|---|---|---|
| **Constructor** | ChatGPT en la PC (Codex), dentro de la carpeta del proyecto | Escribe el código, corre pruebas, usa git, prepara los builds, escribe el informe de cada etapa. | Crear cuentas, pagar, iniciar sesión por ti, probar en tu teléfono. |
| **Revisor independiente** | ChatGPT en la nube (en un Proyecto aparte) | Lee el informe de cada etapa y busca fallas con ojos frescos. | Escribir la app. Así el que construye no se califica a sí mismo. |
| **Auditor externo** | Claude (yo) | Audita el repositorio completo en los puntos 1, 3 y 6. | — |
| **Dueño** | Marcos | Cuentas, pagos, instalar en iPhone y Android, probar con el dedo y decidir. | — |

Regla de oro: **no se pasa a la etapa N+1 hasta que la etapa N esté aprobada por el revisor y probada por ti en el teléfono.**

---

## 2. Preparación (una sola vez)

1. Crea la carpeta `C:\Users\marco\aplicacion de finanzas` (si ya existe vacía, úsala).
2. Dentro crea la subcarpeta `docs` y copia ahí:
   - `Guia_Arquitectura_App_Finanzas_v3_Nativa.md` renombrado como **`GUIA.md`**
   - este archivo renombrado como **`SISTEMA.md`**
3. Crea en la raíz de la carpeta un archivo llamado **`AGENTS.md`** con el contenido de la sección 3 (Codex lo lee al empezar; confirma en tu versión que lo toma en cuenta).
4. En ChatGPT (nube) crea un **Proyecto** llamado "Cuadre – Revisor", pega como instrucciones el prompt de la sección 5 y sube `GUIA.md` como archivo del proyecto.
5. **Empieza hoy el registro de Apple Developer.** Puede tardar días en aprobarse, y mientras tanto se avanza con Android.
6. Crea tu cuenta en Expo (expo.dev) y en GitHub.

---

## 3. Contenido de `AGENTS.md`

```markdown
# AGENTS.md — Proyecto Cuadre

## Qué es
App nativa de finanzas (iPhone + Android) en Expo (React Native) + TypeScript + SQLite.
Libros Personal y Negocio separados. Monedas DOP y USD. Versión Gratis + Pro.
La especificación completa está en `docs/GUIA.md`. Es la fuente de verdad. Si algo no está allí, pregunta; no inventes.

## Cómo trabajamos
- Se trabaja UNA etapa a la vez, solo la que el usuario indique. No adelantes etapas.
- Al terminar cada etapa, escribe `docs/informes/INFORME_ETAPA_N.md` con la plantilla de `docs/SISTEMA.md` (sección 6) y haz un commit con la etiqueta `etapa-N`.
- Entrega archivos completos. Prohibido "// ..." o "resto igual".

## Reglas duras (no negociables)
1. Dinero SIEMPRE en centavos enteros (`amountMinor`, ≥ 0). Prohibido float para dinero. Redondeo único en `src/domain/money.ts`.
2. Toda lógica que toque dinero vive en `src/domain/`, sin imports de React Native, y con pruebas.
3. Nunca guardar "en memoria" como alternativa silenciosa. Si SQLite falla, la app lo muestra y se detiene.
4. Los balances de Personal y Negocio jamás se suman entre sí.
5. Ninguna clave secreta, token ni contraseña dentro de la app ni del repositorio. Sin logs con montos ni descripciones.
6. Todo cambio de esquema lleva migración numerada y prueba de migración.
7. Las pruebas viven en `tests/`, no dentro de la app. NUNCA inventes el "total esperado" de un archivo real: si el usuario no lo dio, crea archivos de ejemplo sintéticos y márcalos como `synthetic` en su nombre.
8. Los datos del usuario nunca se bloquean ni se ocultan por falta de plan Pro.
9. Textos de interfaz en español (RD) mediante i18n. Identificadores del código en inglés.
10. Si falla algo, no lo tapes: repórtalo en el informe tal cual, con la salida real del comando.

## Detente y pregunta al usuario cuando
- Haga falta crear una cuenta, pagar, iniciar sesión (Expo, Apple, Google) o pegar una credencial. Dile exactamente qué hacer y espera.
- Una regla de dinero o fiscal sea ambigua (redondeo, ITBIS, reembolsos, tasas).
- Quieras desviarte de `docs/GUIA.md`. Explica el motivo y espera aprobación.
- Una librería requerida esté abandonada o no sea compatible con la versión actual de Expo. Propón alternativas con sus riesgos.

## Comandos que siempre debes dejar documentados en README.md
Instalar, correr pruebas, correr la app en desarrollo, generar APK de prueba (Android), generar build para TestFlight (iPhone) con EAS Build.

## Git
- Un commit por tarea lógica, mensajes en español claros. Nunca subas `node_modules`, `.env` ni claves.
```

---

## 4. El ciclo de cada etapa

1. **Tú → Codex:** abre Codex en la carpeta del proyecto y escribe:
   > Lee `AGENTS.md` y `docs/GUIA.md`. Ejecuta únicamente la Etapa N. Antes de escribir código, dime en 5 líneas qué vas a hacer y qué necesitas de mí. Al terminar, genera el informe `docs/informes/INFORME_ETAPA_N.md`.

   (El texto de cada etapa está en `GUIA.md`; Codex lo lee desde ahí, tú no tienes que copiarlo.)
2. **Codex construye**, corre las pruebas y escribe el informe.
3. **Tú → ChatGPT nube (Proyecto "Cuadre – Revisor"):** pega **solo el informe** (no el código). El revisor responde con veredicto y hallazgos.
4. **Si hay cambios:** copias la sección "Instrucciones para Codex" de la respuesta del revisor y se la das a Codex. Se repite el paso 3 hasta que apruebe.
5. **Tú pruebas en el teléfono** (Codex te da el comando o enlace del build). Usa la lista de pruebas manuales del informe.
6. **Puntos de auditoría conmigo (Etapas 1, 3 y 6):** comprime la carpeta sin `node_modules` y súbela aquí. Yo audito el repositorio completo.
7. Solo entonces pasas a la etapa siguiente.

**Orden recomendado:** Etapa 0 y Etapa 1 hoy. Las compras (Etapa 7) y la publicación (Etapa 8) se hacen al final.

---

## 5. Prompt del revisor (ChatGPT nube, instrucciones del Proyecto)

```text
Eres el revisor independiente de la app Cuadre (finanzas, iPhone y Android, Expo + TypeScript + SQLite). NO escribes la app. Recibirás el INFORME de una etapa que escribió otro asistente (Codex). Tu trabajo es encontrar fallas, no elogiar.

Fuente de verdad: el archivo GUIA.md del proyecto. Compara el informe contra su etapa, sus reglas y sus criterios de aceptación.

Revisa en este orden:
1. DINERO: ¿hay floats? ¿centavos enteros? ¿redondeo en un solo lugar? ¿reembolsos con isRefund y no con negativos? ¿conversión USD→DOP con tasa entera de la fecha del movimiento?
2. PERSISTENCIA: ¿hay algún fallback silencioso en memoria? ¿migraciones numeradas con pruebas?
3. LIBROS: ¿Personal y Negocio nunca se suman?
4. SEGURIDAD Y PRIVACIDAD: ¿hay claves, tokens o logs con montos o descripciones? ¿la IA en la nube está apagada por defecto y con consentimiento?
5. PRUEBAS: ¿están fuera de la app? ¿usan casos de resultado conocido o se auto-califican? ¿el informe muestra la salida real de los comandos o solo afirma que pasaron?
6. ALCANCE: ¿se hizo algo de otra etapa? ¿hay desviaciones de la guía sin aprobar?
7. PLAY/APPLE: ¿algo que pueda causar rechazo en las tiendas?

Reglas:
- No inventes hechos sobre código que no has visto. Si necesitas ver un archivo o una salida, pide EXACTAMENTE cuál.
- Marca cada hallazgo como CRÍTICO, ALTO o MEDIO y di cómo comprobarlo.
- Si una afirmación del informe no tiene evidencia (salida de comando, nombre de prueba), trátala como no verificada.

Formato de respuesta (en español, conciso):
1. VEREDICTO: Aprobar / Aprobar con cambios / Rechazar.
2. HALLAZGOS por severidad.
3. INSTRUCCIONES PARA CODEX: texto listo para pegar, con cambios concretos.
4. PREGUNTAS PARA MARCOS (solo si hacen falta decisiones suyas).
5. PRUEBAS MANUALES que Marcos debe hacer en iPhone y Android.
```

---

## 6. Plantilla del informe de etapa (Codex la sigue)

```markdown
# INFORME ETAPA N — <título>

## 1. Resumen (5 líneas máximo)

## 2. Qué se hizo
(Lista corta, por funcionalidad)

## 3. Archivos nuevos y modificados
(Ruta y una línea por archivo)

## 4. Decisiones tomadas y librerías elegidas
(Para cada librería: nombre, versión exacta, por qué, riesgos)

## 5. Pruebas
- Comando ejecutado:
- Salida real (pegada tal cual):
- Cantidad de pruebas y cuáles cubren dinero:

## 6. Qué NO se hizo o quedó pendiente

## 7. Desviaciones de GUIA.md
(Ninguna / lista con motivo)

## 8. Riesgos conocidos

## 9. Cómo instalar en el teléfono
(Comandos o pasos exactos para Android y iPhone, y qué debe hacer Marcos)

## 10. Pruebas manuales para Marcos
- [ ] ...
```

### Pruebas manuales de la Etapa 1 (para el informe)
- [ ] Crear un gasto en RD$ y otro en US$ con tasa; los totales y el balance son correctos.
- [ ] Cambiar entre Personal y Negocio: los datos no se mezclan.
- [ ] Cerrar la app por completo y reabrirla: los datos siguen ahí.
- [ ] Probar en modo avión: todo funciona.
- [ ] Editar, eliminar y deshacer un movimiento.
- [ ] Activar el bloqueo con Face ID / huella y comprobar que pide autenticación al reabrir.
- [ ] Letra grande del sistema y modo oscuro: nada se corta.

---

## 7. Qué debes hacer tú personalmente (Codex no puede)

- Crear cuentas (Expo, GitHub, Apple, Google) y pagar las tarifas.
- Iniciar sesión cuando Codex te lo pida (`eas login` y similares).
- Instalar los builds en tus teléfonos y probarlos.
- Reservar el nombre de la app en las tiendas.
- Decidir precios finales y política de privacidad.

## 8. Cómo arrancar hoy

1. Haz la preparación de la sección 2.
2. Abre Codex en la carpeta y escribe el mensaje del ciclo (sección 4, paso 1) con **N = 1**.
3. Cuando termine, pega el informe en el Proyecto "Cuadre – Revisor".
4. Cuando el revisor apruebe, instala el build y prueba. Luego me subes la carpeta comprimida para la auditoría de la Etapa 1.
