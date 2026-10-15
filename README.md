# Cuadre

Aplicación nativa local-first para controlar gastos e ingresos personales y de negocio en DOP y USD.

## Estado

Etapa 1 en desarrollo: núcleo monetario, SQLite cifrado, libros separados, movimientos manuales y balance mensual.

## Requisitos

- Node.js 24 o versión LTS compatible.
- Cuenta Expo únicamente para compilar en EAS.
- Development build: SQLCipher y Face ID no funcionan completamente en Expo Go.

## Comandos

```powershell
npm install
npm test
npm run typecheck
npm run doctor
npx expo start --dev-client
```

### Build Android interno

Requiere iniciar sesión primero mediante `npx eas-cli@latest login`:

```powershell
npx eas-cli@latest build --platform android --profile preview
```

### Build iPhone interno/TestFlight

Requiere una cuenta activa de Apple Developer y autenticación interactiva:

```powershell
npx eas-cli@latest build --platform ios --profile preview
npx eas-cli@latest build --platform ios --profile production
npx eas-cli@latest submit --platform ios --profile production
```

## Seguridad

- Base local cifrada con SQLCipher.
- Clave aleatoria guardada en SecureStore/Keychain.
- Sin fallback silencioso ni claves de IA.
- `com.marcosfeliz.cuadre` es provisional hasta decidir el publicador de las tiendas.

## Documentación

- `docs/GUIA.md`: guía v3.1 de Claude.
- `docs/DECISIONES_V3_2.md`: correcciones que prevalecen.
- `docs/SISTEMA.md`: ciclo de construcción y auditoría.

