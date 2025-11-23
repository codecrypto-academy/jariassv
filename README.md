# Superfluid EUR Streaming Project

Aplicación completa de streaming de dinero en tiempo real utilizando el protocolo Superfluid. Permite enviar flujos continuos de una stablecoin EUR (Euro) a múltiples destinatarios a una tasa constante de 2000 EUR/mes.

## 🚀 Inicio Rápido

### Prerrequisitos

- Node.js 18+ y npm
- Foundry (forge, anvil, cast)
- Git

### Instalación

1. **Clonar el repositorio**
   ```bash
   git clone <repository-url>
   cd 05-SUPERFLUID
   ```

2. **Instalar dependencias de Smart Contracts**
   ```bash
   cd sc
   forge install
   ```

3. **Instalar dependencias del Frontend**
   ```bash
   cd web
   npm install
   ```

### Desarrollo

1. **Levantar Anvil con fork de mainnet**
   ```bash
   anvil --chain-id 31337 --fork-url https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY
   ```

2. **Desplegar contratos**
   ```bash
   cd sc
   forge script script/DeployAll.s.sol:DeployAllScript \
     --rpc-url http://127.0.0.1:8545 \
     --private-key 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
     --broadcast
   ```

3. **Configurar addresses en web/src/config/web3.ts**
   - Copiar address del contrato EUR desplegado
   - Copiar address del Super Token EURx creado

4. **Iniciar aplicación web**
   ```bash
   cd web
   npm run dev
   ```

5. **Abrir en el navegador**
   ```
   http://localhost:3000
   ```

## 📁 Estructura del Proyecto

```
05-SUPERFLUID/
├── sc/              # Smart Contracts (Foundry)
│   ├── src/
│   ├── script/
│   └── test/
├── web/             # Frontend (Next.js 15 + React 19)
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── lib/
│   │   └── config/
│   └── public/
└── docs/            # Documentación
```

## 🛠️ Tecnologías

### Smart Contracts
- Solidity 0.8.28
- Foundry
- OpenZeppelin Contracts 5.1.0

### Frontend
- Next.js 15.5.4
- React 19.1.0
- TypeScript
- Tailwind CSS 3.4
- ethers.js 5.7.2
- Superfluid SDK 0.9.0

## 📚 Documentación

- [Plan de Trabajo](./docs/01%20PLAN%20DE%20TRABAJO.md)
- [Definición del Proyecto](./docs/00%20DEFINICION%20Y%20TRABAJO%20A%20REALIZAR.md)

## 📝 Licencia

Desarrollado con fines educativos para CodeCrypto Academy

