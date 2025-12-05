# 💰 Superfluid EUR Streaming Project

Aplicación completa de streaming de dinero en tiempo real utilizando el protocolo Superfluid. Permite enviar flujos continuos de una stablecoin EUR (Euro) a múltiples destinatarios a una tasa constante configurable.

## 📋 Tabla de Contenidos

- [Características](#-características)
- [Arquitectura](#-arquitectura)
- [Prerrequisitos](#-prerrequisitos)
- [Instalación](#-instalación)
- [Configuración](#-configuración)
- [Uso](#-uso)
- [Estructura del Proyecto](#-estructura-del-proyecto)
- [Tecnologías](#-tecnologías)
- [Conceptos Clave](#-conceptos-clave)
- [Documentación](#-documentación)
- [Troubleshooting](#-troubleshooting)
- [Licencia](#-licencia)

## ✨ Características

- 🪙 **Token ERC20 Personalizado**: Token EUR con funciones de mint y burn
- 🔄 **Super Tokens**: Conversión de EUR a EURx (Super Token) para habilitar streaming
- 💸 **Streaming en Tiempo Real**: Envío continuo de dinero a múltiples destinatarios
- 📊 **Dashboard Interactivo**: Interfaz moderna para gestionar streams y balances
- ⚡ **Actualización en Tiempo Real**: Balances y streams actualizados automáticamente
- 🎛️ **Gestión de Flows**: Crear, pausar, reanudar y actualizar streams
- 🔐 **Desarrollo Local**: Fork de mainnet con Anvil para testing local
- 📱 **Responsive Design**: Interfaz adaptada para diferentes dispositivos

## 🏗️ Arquitectura

El proyecto está dividido en dos partes principales:

### Smart Contracts (`sc/`)
- **Euro.sol**: Token ERC20 personalizado con supply inicial de 10,000,000 EUR
- **Scripts de Deployment**: Automatización del despliegue de contratos y creación de Super Tokens
- **Tests**: Suite de pruebas para validar funcionalidad de contratos

### Frontend (`web/`)
- **Next.js 15**: Framework React con App Router
- **Superfluid SDK**: Integración con el protocolo Superfluid
- **Contextos React**: Gestión de estado global (Web3, Streams, Transactions)
- **Componentes Modulares**: Dashboard, gestión de tokens, creación de streams, etc.

## 📦 Prerrequisitos

Antes de comenzar, asegúrate de tener instalado:

- **Node.js** 18+ y npm
- **Foundry** (forge, anvil, cast) - [Instalación](https://book.getfoundry.sh/getting-started/installation)
- **Git**
- **API Key de RPC** (opcional pero recomendado):
  - [Alchemy](https://www.alchemy.com/) (recomendado)
  - [Infura](https://www.infura.io/)
  - [QuickNode](https://www.quicknode.com/)

## 🚀 Instalación

### 1. Clonar el repositorio

```bash
git clone <repository-url>
cd 05-SUPERFLUID
```

### 2. Instalar dependencias

#### Smart Contracts

```bash
cd sc
forge install
```

#### Frontend

```bash
cd web
npm install
```

## ⚙️ Configuración

### Opción 1: Script Automatizado (Recomendado)

El script `deploy.sh` automatiza todo el proceso:

```bash
./scripts/deploy.sh
```

El script:
1. ✅ Verifica/inicia Anvil con fork de mainnet
2. ✅ Despliega el contrato EUR
3. ✅ Crea el Super Token EURx
4. ✅ Configura variables de entorno
5. ✅ Opcionalmente inicia el servidor web

Para iniciar también el servidor web:

```bash
./scripts/deploy.sh --start-web
```

### Opción 2: Configuración Manual

#### 1. Iniciar Anvil con fork de mainnet

```bash
anvil --chain-id 31337 --fork-url https://eth-mainnet.g.alchemy.com/v2/YOUR_API_KEY
```

#### 2. Desplegar contratos

```bash
cd sc
forge script script/DeployAll.s.sol:DeployAllScript \
  --rpc-url http://127.0.0.1:8545 \
  --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
  --broadcast
```

#### 3. Configurar variables de entorno

Crea `web/.env.local`:

```env
NEXT_PUBLIC_EUR_ADDRESS=0x...  # Dirección del contrato EUR desplegado
NEXT_PUBLIC_EURX_ADDRESS=0x... # Dirección del Super Token EURx creado
NEXT_PUBLIC_RPC_URL=http://127.0.0.1:8545
```

## 🎮 Uso

### Iniciar la aplicación

```bash
cd web
npm run dev
```

Abre tu navegador en `http://localhost:3000`

### Funcionalidades principales

1. **Dashboard**: Visualiza información de contratos y balances
2. **Streaming Accounts**: Lista de cuentas recibiendo streams con balances en tiempo real
3. **Create Stream**: Crea nuevos streams a direcciones específicas
4. **Token Management**: Convierte EUR ↔ EURx (upgrade/downgrade)
5. **Contract Info**: Información detallada de contratos desplegados

### Flujo de trabajo típico

1. **Conectar Wallet**: La aplicación se conecta automáticamente a Anvil
2. **Upgrade a EURx**: Convierte EUR a Super Token EURx para habilitar streaming
3. **Crear Stream**: Agrega una dirección destinataria y crea un stream
4. **Monitorear**: Observa cómo el balance aumenta en tiempo real
5. **Gestionar**: Pausa, reanuda o actualiza streams según necesites

## 📁 Estructura del Proyecto

```
05-SUPERFLUID/
├── sc/                          # Smart Contracts (Foundry)
│   ├── src/
│   │   └── Euro.sol            # Token ERC20 personalizado
│   ├── script/
│   │   ├── DeployEuro.s.sol    # Script para desplegar EUR
│   │   └── DeployAll.s.sol     # Script completo (EUR + EURx)
│   ├── test/
│   │   └── Euro.t.sol          # Tests del token
│   ├── lib/                     # Dependencias (OpenZeppelin)
│   └── foundry.toml            # Configuración de Foundry
│
├── web/                         # Frontend (Next.js 15)
│   ├── src/
│   │   ├── app/                # Páginas (App Router)
│   │   │   ├── page.tsx        # Dashboard principal
│   │   │   ├── streaming/      # Panel de streams
│   │   │   ├── create/         # Crear stream
│   │   │   ├── tokens/         # Gestión de tokens
│   │   │   └── contract/       # Info de contratos
│   │   ├── components/         # Componentes React
│   │   │   ├── Dashboard.tsx
│   │   │   ├── StreamingAccounts.tsx
│   │   │   ├── CreateStream.tsx
│   │   │   ├── TokenManagement.tsx
│   │   │   └── ...
│   │   ├── lib/                # Funciones de negocio
│   │   │   ├── superfluid.ts   # Integración Superfluid
│   │   │   └── streams.ts      # Utilidades de streams
│   │   ├── contexts/           # Contextos React
│   │   │   ├── Web3Context.tsx
│   │   │   ├── StreamsContext.tsx
│   │   │   └── TransactionContext.tsx
│   │   ├── hooks/              # Custom hooks
│   │   ├── config/             # Configuración
│   │   │   └── web3.ts         # Direcciones y config
│   │   └── types/              # Tipos TypeScript
│   └── package.json
│
├── scripts/
│   └── deploy.sh               # Script de deployment automatizado
│
└── docs/                       # Documentación
    ├── 00 DEFINICION Y TRABAJO A REALIZAR.md
    ├── 01 PLAN DE TRABAJO.md
    └── 02 CONFIGURACION MANUAL.md
```

## 🛠️ Tecnologías

### Smart Contracts
- **Solidity** 0.8.28
- **Foundry** (forge, anvil, cast)
- **OpenZeppelin Contracts** 5.1.0

### Frontend
- **Next.js** 15.5.4
- **React** 19.1.0
- **TypeScript**
- **Tailwind CSS** 3.4
- **ethers.js** 5.7.2
- **@superfluid-finance/sdk-core** 0.9.0

### Desarrollo
- **Anvil**: Node local de Ethereum con fork de mainnet
- **ESLint**: Linting de código
- **Git**: Control de versiones

## 🧠 Conceptos Clave

### Super Tokens

Los Super Tokens son versiones "envueltas" de tokens ERC20 que habilitan capacidades de streaming. Para hacer streaming:

1. Tener tokens EUR (ERC20 normal)
2. Hacer "upgrade" a EURx (Super Token)
3. Crear flows con EURx

### Flow Rate

El flow rate es la cantidad de tokens por segundo que se envían. Para 2000 EUR/mes:

```
2000 EUR/mes = 2000 / (30 días × 24 horas × 60 min × 60 seg)
            = 2000 / 2,592,000 segundos
            = 0.000771604938271604 EUR/segundo
            = 771604938271604 wei/segundo
```

### Constant Flow Agreement (CFA)

El CFA es el módulo de Superfluid que gestiona los streams. Cuando creas un flow:
- Se bloquea un depósito de seguridad
- Los tokens fluyen automáticamente cada segundo
- El balance del receptor aumenta en tiempo real
- No necesitas hacer transacciones continuas

## 📚 Documentación

- [Definición del Proyecto](./docs/00%20DEFINICION%20Y%20TRABAJO%20A%20REALIZAR.md)
- [Plan de Trabajo](./docs/01%20PLAN%20DE%20TRABAJO.md)
- [Configuración Manual](./docs/02%20CONFIGURACION%20MANUAL.md)

### Recursos Externos

- [Documentación Superfluid](https://docs.superfluid.finance/)
- [Foundry Book](https://book.getfoundry.sh/)
- [Next.js Docs](https://nextjs.org/docs)
- [OpenZeppelin Contracts](https://docs.openzeppelin.com/contracts/)
- [Ethers.js Documentation](https://docs.ethers.org/v5/)

## 🔧 Troubleshooting

### Error: "Fork de mainnet no está activo"

**Solución**: Asegúrate de que Anvil esté corriendo con fork de mainnet:

```bash
anvil --chain-id 31337 --fork-url https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY
```

### Error: "EURx contract address not configured"

**Solución**: Verifica que las direcciones estén configuradas en `web/.env.local`:

```env
NEXT_PUBLIC_EUR_ADDRESS=0x...
NEXT_PUBLIC_EURX_ADDRESS=0x...
```

### Error: "BlockOutOfRangeError"

**Solución**: El SDK está intentando leer un bloque que no existe en Anvil. Reinicia Anvil con fork:

```bash
./scripts/deploy.sh
```

### Los balances no se actualizan

**Solución**: 
- Verifica que el stream esté activo
- Espera unos segundos (la actualización es cada 5 segundos)
- Revisa la consola del navegador para errores

### No se puede crear EURx

**Solución**:
- Verifica que el fork de mainnet esté activo
- Asegúrate de tener EUR tokens para aprobar
- Revisa que el contrato EUR esté desplegado correctamente

## 🎯 Casos de Uso

Este proyecto simula casos de uso reales como:

- 💼 **Nóminas**: Pagar salarios en tiempo real
- 📅 **Suscripciones**: Pagos continuos por servicios
- 🔓 **Vesting**: Liberación gradual de tokens
- 🏠 **Rentas**: Pagos de alquiler automáticos
- ❤️ **Donaciones**: Contribuciones continuas

## 🧪 Testing

### Tests de Smart Contracts

```bash
cd sc
forge test
```

### Tests con verbosidad

```bash
forge test -vvv
```

## 📝 Licencia

Desarrollado con fines educativos para **CodeCrypto Academy**.

---

## 🤝 Contribuciones

Este es un proyecto educativo. Siéntete libre de hacer fork y experimentar con él.

## 📧 Contacto

Para preguntas o sugerencias sobre este proyecto, consulta la documentación en la carpeta `docs/`.

---

**¡Disfruta explorando el streaming de dinero en tiempo real con Superfluid!** 🚀
