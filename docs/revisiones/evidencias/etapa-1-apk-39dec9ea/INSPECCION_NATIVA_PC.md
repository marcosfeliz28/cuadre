# Inspección estática nativa del APK — PC

Fecha: 15 de octubre de 2026. Entorno: Windows. Esta evidencia corresponde al APK descargado desde el build EAS `39dec9ea-2021-4b86-865a-6c2043d858d1`, SHA-256 `69D81045B423F65C3FD2ACFB4D779FA083E2823EE8A39E833E829E4FE966A585`.

Nota de revisión documental de ChatGPT Nube: los tamaños, hashes y nombres encontrados de este documento son resultados publicados por PC. Nube acepta su atribución y alcance estático; no descargó el APK ni repitió la extracción, el cálculo de hashes o la búsqueda binaria.

## Objetivo y límite

Se inspeccionó el contenedor APK ya descargado, sin ejecutar la aplicación. El resultado demuestra que el artefacto empaqueta Expo SQLite y criptografía nativa para sus cuatro ABI, y que la biblioteca arm64 contiene símbolos de SQLCipher. **No demuestra** que un teléfono haya cargado esas bibliotecas, que la base creada esté cifrada, que una clave errónea falle ni que SecureStore y el bloqueo funcionen. Es evidencia parcial para preparar PF-20, no un resultado `PASA` de PF-20/PF-21.

## Contenedor

- Longitud: `131948267` bytes.
- Entradas ZIP/APK: `1319`.
- `AndroidManifest.xml`: presente.
- `classes.dex`: presente.
- Bibliotecas `.so`: `100`.

## Bibliotecas relevantes por ABI

| Entrada | Bytes | SHA-256 |
|---|---:|---|
| `lib/arm64-v8a/libcrypto.so` | 4,978,952 | `DA06AB9B38E9E28D2F9AB0040D398EC076D981F3A309325971A978E6135B80B1` |
| `lib/arm64-v8a/libexpo-sqlite.so` | 1,901,760 | `332667D50AF1605243C7F6C9E2FD21D6FDA73611C3E262B43BE5351CD1090F57` |
| `lib/armeabi-v7a/libcrypto.so` | 3,396,428 | `FE585FE705A8EBC2F361D9C23E633EF472DAE10891FA5FC12346014ED41249BD` |
| `lib/armeabi-v7a/libexpo-sqlite.so` | 1,321,604 | `DD5946AB75267A1B5868B30244218B627F1E1F8CCE034EBFA606782D45AEC675` |
| `lib/x86/libcrypto.so` | 4,123,944 | `080B5E1D75CD5E82421F4F43C1C196D1C46B9CE5420B4990C22EEB7AC3D8E640` |
| `lib/x86/libexpo-sqlite.so` | 2,071,616 | `07A670BEF5C21FE253CEFF9F731202C5ADA5A6CD247A30BCD16EA9BE6EF01CEF` |
| `lib/x86_64/libcrypto.so` | 5,290,856 | `1FED4B49167584599FF044830544106A801290D4716A8367610DF78D0B476CD5` |
| `lib/x86_64/libexpo-sqlite.so` | 1,959,656 | `649D6358FFA1C66463B597E30AD57A10BF9A6A6EE9B394525FF0517A51148577` |

## Símbolos observados

La búsqueda binaria sobre `lib/arm64-v8a/libexpo-sqlite.so` encontró:

```text
cipher_version
sqlite3_key
sqlite3_rekey
```

La biblioteca arm64 extraída produjo SHA-256 `332667D50AF1605243C7F6C9E2FD21D6FDA73611C3E262B43BE5351CD1090F57`, igual al hash calculado directamente desde la entrada del APK.

## Próxima evidencia necesaria

En un dispositivo físico identificado se debe completar PF-20: abrir con la clave correcta, rechazar clave incorrecta/ausente y comprobar que SQLite estándar no puede leer una copia cifrada. PF-21 debe provocar por un método controlado los fallos de SecureStore sin publicar claves ni tocar datos reales. Un emulador puede aportar una comprobación nativa complementaria, registrada por separado, pero no completa la prueba física del candidato. Hasta obtener los resultados exigidos, ambos controles permanecen `PENDIENTE` o `BLOQUEADO`.

