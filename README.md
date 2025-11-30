# 🔐 SafeWallet - Ethereum Wallet Chrome Extension

SafeWallet es una extensión de navegador Chrome que funciona como una wallet (billetera) de criptomonedas Ethereum, similar a MetaMask, implementando los estándares más importantes del ecosistema Web3.

## ✨ Características

- ✅ **EIP-1193**: Ethereum Provider JavaScript API
- ✅ **EIP-712**: Typed Structured Data Signing
- ✅ **EIP-1559**: Fee Market Change (Gas management)
- ✅ **EIP-6963**: Multi Injected Provider Discovery
- ✅ **BIP-39**: Mnemonic Phrases (12 palabras)
- ✅ **BIP-44**: HD Wallet Derivation
- ✅ **Manifest V3**: Chrome Extension moderna

## 🏗️ Arquitectura

### Componentes Principales

```
┌─────────────────┐
│  index.html     │ ← Popup principal (App.tsx)
│  connect.html   │ ← Selección de cuenta (Connect.tsx)
│  notification   │ ← Confirmación de firmas (Notification.tsx)
└────────┬────────┘
         │
    ┌────▼────┐
    │background│ ← Service Worker (background.ts)
    │  .ts    │   - Maneja RPC requests
    │         │   - Firma transacciones con ethers
    └────┬────┘
         │
    ┌────▼────┐
    │content- │ ← Content Script (content-script.ts)
    │script.ts│   - Relay de mensajes
    └────┬────┘
         │
    ┌────▼────┐
    │inject.ts│ ← Inject Script
    │         │   - window.safewallet
    └─────────┘
```

### Flujo de Datos

1. **Página Web** → `window.safewallet.request()`
2. **inject.ts** → `postMessage` → **content-script.ts**
3. **content-script.ts** → `chrome.runtime.sendMessage` → **background.ts**
4. **background.ts** → Procesa y responde
5. **Respuesta** → Mismo camino de vuelta

## 🚀 Instalación

### Requisitos Previos

- Node.js 18+ 
- npm o yarn
- Chrome o Edge (navegador basado en Chromium)

### Pasos

1. **Clonar el repositorio:**
   ```bash
   cd 05-CHROME_WALLET
   ```

2. **Instalar dependencias:**
   ```bash
   npm install
   ```

3. **Construir la extensión:**
   ```bash
   npm run build
   ```

4. **Cargar en Chrome:**
   - Abre Chrome y ve a `chrome://extensions/`
   - Activa el "Modo de desarrollador"
   - Haz clic en "Cargar extensión sin empaquetar"
   - Selecciona la carpeta `dist/`

## 📖 Uso

### 1. Configurar Wallet

1. Abre la extensión haciendo clic en el ícono
2. Ingresa tu mnemonic de 12 palabras
3. Haz clic en "Cargar Wallet"
4. La wallet derivará 5 cuentas automáticamente

**Para desarrollo, usa este mnemonic (compatible con Anvil/Foundry):**
```
test test test test test test test test test test test junk
```

### 2. Conectar desde dApp

```javascript
// Verificar si SafeWallet está disponible
if (typeof window.safewallet !== 'undefined') {
  // Solicitar conexión
  const accounts = await window.safewallet.request({
    method: 'eth_requestAccounts'
  })
  
  console.log('Conectado a:', accounts[0])
  
  // Escuchar eventos
  window.safewallet.on('accountsChanged', (accounts) => {
    console.log('Cuenta cambiada:', accounts[0])
  })
  
  window.safewallet.on('chainChanged', (chainId) => {
    console.log('Red cambiada:', chainId)
  })
}
```

### 3. Enviar Transacción

```javascript
const txHash = await window.safewallet.request({
  method: 'eth_sendTransaction',
  params: [{
    from: accounts[0],
    to: '0x70997970C51812dc3A010C7d01b50e0d17dc79C8',
    value: '0x' + (0.1 * 1e18).toString(16),
    data: '0x'
  }]
})

console.log('TX enviada:', txHash)
```

### 4. Firmar Mensaje EIP-712

```javascript
const typedData = {
  types: {
    EIP712Domain: [
      { name: 'name', type: 'string' },
      { name: 'version', type: 'string' },
      { name: 'chainId', type: 'uint256' },
      { name: 'verifyingContract', type: 'address' }
    ],
    Person: [
      { name: 'name', type: 'string' },
      { name: 'wallet', type: 'address' }
    ]
  },
  domain: {
    name: 'My App',
    version: '1',
    chainId: 31337,
    verifyingContract: '0x0000000000000000000000000000000000000000'
  },
  message: {
    name: 'Alice',
    wallet: accounts[0]
  }
}

const signature = await window.safewallet.request({
  method: 'eth_signTypedData_v4',
  params: [accounts[0], JSON.stringify(typedData)]
})
```

## 🛠️ Scripts de Deployment

El proyecto incluye un script de deployment para facilitar el desarrollo:

```bash
# Iniciar Anvil (blockchain local)
./scripts/deploy.sh start

# Detener Anvil
./scripts/deploy.sh stop

# Reiniciar Anvil
./scripts/deploy.sh restart

# Construir extensión
./scripts/deploy.sh build

# Setup completo (configurar + iniciar + build)
./scripts/deploy.sh full

# Ver ayuda
./scripts/deploy.sh help
```

### Configuración de Variables

El script crea un archivo `.env` automáticamente:

```env
RPC_URL=http://localhost:8545
CHAIN_ID=31337
NETWORK_NAME=Anvil Local
MNEMONIC=test test test test test test test test test test test junk
NUM_ACCOUNTS=5
```

## 🧪 Testing

Abre `test.html` en tu navegador para probar todas las funcionalidades:

1. Conecta la wallet
2. Obtén balance
3. Envía transacciones
4. Firma mensajes EIP-712
5. Cambia de red

## 📚 Documentación

- [01. Inicio Rápido](./docs/01-INICIO_RAPIDO.md) - Guía rápida para comenzar
- [02. Configuración de Foundry](./docs/02-FOUNDRY_SETUP.md) - Setup de Anvil/Foundry
- [03. Estructura del Proyecto](./docs/03-ESTRUCTURA_PROYECTO.md) - Arquitectura y componentes
- [04. Plan de Trabajo](./docs/04-PLAN_DE_TRABAJO.md) - Plan detallado de desarrollo
- [05. Especificaciones Técnicas](./docs/05-TAREA_PARA_ESTUDIANTE.md) - Documentación completa del proyecto
- [06. Cambios Foundry](./docs/06-CAMBIOS_FOUNDRY.md) - Historial de migración a Foundry
- [🎥 Video Demo](./docs/Demo-Wallet.mp4) - Demostración en video de la wallet

## 🔧 Estructura del Proyecto

```
05-CHROME_WALLET/
├── src/
│   ├── config/          # Configuración global
│   │   ├── constants.ts
│   │   └── networks.ts
│   ├── types/           # Tipos TypeScript
│   │   └── index.ts
│   ├── utils/           # Utilidades
│   │   ├── storage.ts
│   │   └── logger.ts
│   ├── App.tsx          # Componente principal del popup
│   ├── Connect.tsx      # Componente de conexión
│   ├── Notification.tsx # Componente de confirmación
│   ├── background.ts    # Service Worker
│   ├── content-script.ts# Content Script
│   ├── inject.ts        # Inject Script
│   └── manifest.ts      # Manifest generator
├── scripts/
│   └── deploy.sh        # Script de deployment
├── docs/                # Documentación
├── public/              # Archivos estáticos
├── index.html           # HTML del popup
├── connect.html         # HTML de conexión
├── notification.html    # HTML de confirmación
├── test.html            # Aplicación de prueba
└── package.json
```

## 🔐 Seguridad

⚠️ **IMPORTANTE**: Este proyecto es **SOLO para desarrollo y aprendizaje**:

- ❌ NO usar en producción
- ❌ NO almacenar fondos reales
- ❌ NO compartir mnemonic real
- ❌ Mnemonic sin encriptar (solo OK para desarrollo)

Para producción requeriría:
- Encriptación de mnemonic con contraseña
- Auto-lock con timeout
- Auditoría de seguridad
- Validación robusta de inputs

## 📝 Licencia

Este proyecto es educativo y está diseñado para aprendizaje.

## 🤝 Contribuir

Este es un proyecto de aprendizaje. Si encuentras bugs o tienes sugerencias, por favor crea un issue.

---

**Desarrollado con ❤️ para aprender Web3 y Chrome Extensions**

