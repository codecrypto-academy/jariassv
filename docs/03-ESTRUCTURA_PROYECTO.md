# 📁 Estructura del Proyecto SafeWallet

Este documento describe la estructura completa del proyecto y la arquitectura utilizada.

## 🏗️ Arquitectura del Proyecto

### Principios de Diseño

1. **Arquitectura Limpia**: Separación de responsabilidades
2. **Configuración Global**: Variables centralizadas en `src/config/`
3. **Type Safety**: 100% TypeScript con tipos definidos
4. **Separación de Concerns**: UI, lógica y comunicación separadas

## 📂 Estructura de Directorios

```
05-CHROME_WALLET/
│
├── src/                          # Código fuente TypeScript
│   ├── config/                   # Configuración global
│   │   ├── constants.ts         # Constantes y configuración base
│   │   └── networks.ts          # Configuración de redes blockchain
│   │
│   ├── types/                    # Definiciones de tipos TypeScript
│   │   └── index.ts             # Tipos globales (Provider, Storage, etc.)
│   │
│   ├── utils/                    # Utilidades y helpers
│   │   ├── storage.ts           # Abstracción de chrome.storage.local
│   │   └── logger.ts            # Sistema de logging con colores
│   │
│   ├── App.tsx                   # Componente principal del popup
│   ├── App.css                   # Estilos del popup
│   ├── main.tsx                  # Entry point del popup
│   │
│   ├── Connect.tsx               # Componente de conexión (página independiente)
│   ├── Connect.css               # Estilos de conexión
│   ├── connect-main.tsx          # Entry point de conexión
│   │
│   ├── Notification.tsx          # Componente de confirmación (página independiente)
│   ├── Notification.css          # Estilos de confirmación
│   ├── notification-main.tsx     # Entry point de confirmación
│   │
│   ├── background.ts             # Service Worker (maneja RPC y firma)
│   ├── content-script.ts         # Content Script (relay de mensajes)
│   ├── inject.ts                 # Inject Script (window.safewallet)
│   └── manifest.ts               # Manifest generator (TypeScript → JSON)
│
├── scripts/                      # Scripts de desarrollo y deployment
│   └── deploy.sh                 # Script completo de deployment
│
├── docs/                         # Documentación del proyecto
│   ├── 01-INICIO_RAPIDO.md      # Guía rápida para comenzar
│   ├── 02-FOUNDRY_SETUP.md      # Configuración de Foundry/Anvil
│   ├── 03-ESTRUCTURA_PROYECTO.md # Este archivo
│   ├── 04-PLAN_DE_TRABAJO.md    # Plan detallado de desarrollo
│   ├── 05-TAREA_PARA_ESTUDIANTE.md # Especificaciones técnicas completas
│   └── 06-CAMBIOS_FOUNDRY.md    # Historial de migración a Foundry
│
├── public/                       # Archivos estáticos
│   └── vite.svg                  # Icono temporal
│
├── index.html                    # HTML del popup principal
├── connect.html                  # HTML de conexión
├── notification.html             # HTML de confirmación
├── test.html                     # Aplicación de prueba standalone
│
├── package.json                  # Dependencias y scripts npm
├── tsconfig.json                 # Configuración TypeScript principal
├── tsconfig.node.json            # Configuración TypeScript para Node
├── vite.config.ts                # Configuración de Vite
├── .eslintrc.cjs                 # Configuración ESLint
├── .gitignore                    # Archivos ignorados por git
├── .env.example                  # Ejemplo de variables de entorno
└── README.md                     # Documentación principal
```

## 🔧 Archivos de Configuración

### `src/config/constants.ts`
**Propósito**: Variables globales y constantes del proyecto

**Contiene**:
- Redes soportadas (Anvil Local, Sepolia)
- Configuración por defecto
- Storage keys
- Mensajes RPC types
- Métodos RPC soportados
- Provider info para EIP-6963
- Mensajes de error

**Uso**:
```typescript
import { DEFAULT_CONFIG, STORAGE_KEYS, RPC_METHODS } from '@config/constants'
```

### `src/config/networks.ts`
**Propósito**: Utilidades para manejar configuraciones de red

**Funciones**:
- `getNetworkConfig(chainId)`: Obtiene configuración de red
- `getRpcUrl(chainId)`: Obtiene RPC URL por chainId

### `src/types/index.ts`
**Propósito**: Definiciones de tipos TypeScript globales

**Tipos principales**:
- `WalletStorage`: Estructura de datos en storage
- `PendingRequest`: Solicitud pendiente de firma
- `ConnectRequest`: Solicitud de conexión
- `EthereumProvider`: Interfaz EIP-1193
- `Transaction`: Estructura de transacción
- `TypedData`: Estructura EIP-712
- `Log`: Estructura de logs

### `src/utils/storage.ts`
**Propósito**: Abstracción de `chrome.storage.local`

**Funciones principales**:
- `saveMnemonic()` / `getMnemonic()`
- `saveAccounts()` / `getAccounts()`
- `saveCurrentAccount()` / `getCurrentAccount()`
- `saveChainId()` / `getChainId()`
- `savePendingRequest()` / `getPendingRequest()`
- `saveConnectRequest()` / `getConnectRequest()`
- `clearWalletStorage()`

**Ventaja**: Todas las funciones retornan Promises, facilitando async/await

### `src/utils/logger.ts`
**Propósito**: Sistema de logging con colores

**Uso**:
```typescript
import { Logger } from '@utils/logger'

Logger.info('Mensaje informativo')
Logger.success('Operación exitosa')
Logger.error('Error ocurrido', error)
Logger.warning('Advertencia')
```

## 🔄 Flujo de Comunicación

### 1. Página Web → Wallet

```
Página Web
  ↓ window.safewallet.request()
inject.ts
  ↓ postMessage()
content-script.ts
  ↓ chrome.runtime.sendMessage()
background.ts
  ↓ Procesa y responde
  ↑ Respuesta
content-script.ts
  ↑ postMessage()
inject.ts
  ↑ Resolve Promise
Página Web
```

### 2. Popup → Background

```
App.tsx (Popup)
  ↓ chrome.runtime.sendMessage()
background.ts
  ↓ Procesa (derivación de cuentas, etc.)
  ↑ Respuesta
App.tsx (Popup)
```

### 3. Eventos: Background → Todas las Pestañas

```
background.ts (detecta cambio en storage)
  ↓ chrome.tabs.sendMessage()
content-script.ts (en cada pestaña)
  ↓ postMessage()
inject.ts (en cada pestaña)
  ↓ Llama callbacks registrados
Página Web (recibe evento)
```

## 📦 Componentes Principales

### `background.ts` (Service Worker)
**Responsabilidades**:
- ✅ Recibir solicitudes RPC
- ✅ Derivar cuentas HD con ethers
- ✅ Firmar transacciones con ethers
- ✅ Firmar mensajes EIP-712
- ✅ Gestionar queue de solicitudes
- ✅ Emitir eventos a todas las pestañas
- ✅ Abrir ventanas de conexión y confirmación

**Métodos RPC implementados**:
- `wallet_deriveAccounts`
- `eth_requestAccounts`
- `eth_accounts`
- `eth_chainId`
- `eth_getBalance`
- `eth_sendTransaction`
- `eth_signTypedData_v4`
- `wallet_switchEthereumChain`

### `inject.ts` (Provider EIP-1193)
**Responsabilidades**:
- ✅ Crear `window.safewallet`
- ✅ Implementar `request()` method
- ✅ Implementar `on()` y `removeListener()`
- ✅ EIP-6963 provider discovery
- ✅ Relay de eventos desde background

### `content-script.ts` (Relay)
**Responsabilidades**:
- ✅ Inyectar `inject.js` en páginas
- ✅ Relay mensajes: página ↔ background
- ✅ Relay eventos: background → página

### `App.tsx` (Popup Principal)
**Responsabilidades**:
- ✅ UI de gestión de wallet
- ✅ Formulario de mnemonic
- ✅ Lista de cuentas
- ✅ Cambio de cuenta/red
- ✅ Transferencias internas
- ✅ Historial de logs
- ✅ Reset wallet

**NO hace**:
- ❌ No usa ethers directamente
- ❌ No firma transacciones
- ❌ Solo delega al background

### `Connect.tsx` (Página de Conexión)
**Responsabilidades**:
- ✅ Mostrar lista de cuentas disponibles
- ✅ Mostrar balance de cada cuenta
- ✅ Permitir seleccionar cuenta
- ✅ Enviar respuesta al background

### `Notification.tsx` (Página de Confirmación)
**Responsabilidades**:
- ✅ Mostrar detalles de transacción
- ✅ Mostrar datos EIP-712 formateados
- ✅ Aprobar/Rechazar solicitud
- ✅ NO firma (solo aprueba)

## 🚀 Build Process

### Compilación TypeScript
```bash
tsc -b
```
Compila todos los archivos `.ts` a `.js`

### Vite Build
```bash
vite build
```
- Compila React components
- Bundle ethers.js en background.js
- Genera manifest.json desde manifest.ts
- Optimiza y minifica

### Output (dist/)
```
dist/
├── manifest.json          ← Generado desde manifest.ts
├── background.js          ← Compilado (incluye ethers)
├── content-script.js      ← Compilado
├── inject.js              ← Compilado
├── index.html             ← Popup
├── connect.html           ← Conexión
├── notification.html      ← Confirmación
└── assets/
    ├── App-*.js           ← Bundle React del popup
    ├── Connect-*.js       ← Bundle React de conexión
    ├── Notification-*.js  ← Bundle React de confirmación
    └── *.css              ← Estilos compilados
```

## 🔐 Seguridad y Variables Globales

### Configuración Centralizada

Todas las configuraciones están en `src/config/constants.ts`:

```typescript
// Redes
export const NETWORKS = { ... }

// Configuración por defecto
export const DEFAULT_CONFIG = { ... }

// Storage keys
export const STORAGE_KEYS = { ... }

// Métodos RPC
export const RPC_METHODS = { ... }
```

### Variables de Entorno

El script `deploy.sh` crea un archivo `.env` con:
- RPC_URL
- CHAIN_ID
- NETWORK_NAME
- MNEMONIC
- NUM_ACCOUNTS

Estas variables se cargan automáticamente por el script.

## 📝 Convenciones de Código

### Nombres de Variables
- **Constantes**: `UPPER_SNAKE_CASE` (ej: `DEFAULT_CONFIG`)
- **Funciones**: `camelCase` (ej: `getNetworkConfig`)
- **Tipos**: `PascalCase` (ej: `WalletStorage`)

### Imports
```typescript
// Configuración
import { DEFAULT_CONFIG } from '@config/constants'
import { getRpcUrl } from '@config/networks'

// Utilidades
import * as storage from '@utils/storage'
import { Logger } from '@utils/logger'

// Tipos
import type { Transaction, TypedData } from '@types'
```

### Logging
```typescript
Logger.info('Operación iniciada')
Logger.success('Operación completada', result)
Logger.error('Error ocurrido', error)
Logger.warning('Advertencia', data)
```

## 🧪 Testing

El archivo `test.html` proporciona una aplicación standalone para probar:

1. Conexión a wallet
2. Obtener balance
3. Enviar transacciones
4. Firmar mensajes EIP-712
5. Cambiar de red
6. Escuchar eventos

## 📚 Recursos Adicionales

- [01. Inicio Rápido](./01-INICIO_RAPIDO.md) - Guía rápida
- [02. Configuración de Foundry](./02-FOUNDRY_SETUP.md) - Setup de Anvil
- [04. Plan de Trabajo](./04-PLAN_DE_TRABAJO.md) - Fases de desarrollo
- [05. Especificaciones Técnicas](./05-TAREA_PARA_ESTUDIANTE.md) - Documentación completa
- [README](../README.md) - Guía de uso

---

**Esta arquitectura está diseñada para ser:**
- ✅ Mantenible
- ✅ Escalable
- ✅ Testeable
- ✅ Fácil de entender
- ✅ Siguiendo buenas prácticas

