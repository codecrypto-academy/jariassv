# 🔧 Configuración de Foundry/Anvil para SafeWallet

Este documento explica cómo configurar y usar Foundry (Anvil) en lugar de Hardhat con SafeWallet.

## 📋 Diferencias entre Hardhat y Foundry

### Hardhat
- Framework de desarrollo Ethereum en Node.js/TypeScript
- Comando: `npx hardhat node`
- Requiere Node.js y npm

### Foundry (Anvil)
- Framework de desarrollo Ethereum en Rust
- Más rápido y eficiente
- Comando: `anvil`
- Requiere Rust y Foundry

## 🚀 Instalación de Foundry

### Opción 1: Instalación Automática (Recomendada)

```bash
# Instalar Foundry
curl -L https://foundry.paradigm.xyz | bash

# Recargar shell
source ~/.bashrc  # o source ~/.zshrc

# Instalar herramientas
foundryup
```

### Opción 2: Instalación Manual con Cargo

```bash
# Si tienes Rust instalado
cargo install --git https://github.com/foundry-rs/foundry foundry-cli anvil --locked
```

### Verificar Instalación

```bash
anvil --version
forge --version
cast --version
```

## 🔧 Configuración del Proyecto

### Cambios Realizados

El proyecto ya está configurado para usar Anvil. Los cambios principales fueron:

1. **Red local cambiada a "Anvil Local"** en lugar de "Hardhat Local"
2. **Script deploy.sh** ya usa Anvil por defecto
3. **Configuración de RPC** usa `http://localhost:8545` (compatible con ambos)

### Archivos Modificados

- `src/config/constants.ts` - Red ANVIL en lugar de HARDHAT
- `scripts/deploy.sh` - Usa Anvil directamente
- `vite.config.ts` - Comentarios actualizados
- Documentación actualizada

## 📝 Uso con Anvil

### 1. Iniciar Anvil

```bash
# Usando el script (recomendado)
./scripts/deploy.sh start

# O manualmente
anvil --host 0.0.0.0 --port 8545
```

### 2. Verificar que Anvil está Corriendo

```bash
# Verificar proceso
lsof -i :8545

# O ver logs
tail -f anvil.log
```

### 3. Usar con SafeWallet

El mnemonic de prueba es compatible con Anvil:
```
test test test test test test test test test test test junk
```

Anvil genera las mismas cuentas que Hardhat por defecto.

## 🔄 Comandos Útiles de Anvil

### Iniciar con Configuración Personalizada

```bash
# Con más cuentas y fondos
anvil --accounts 10 --balance 100000

# Con bloque automático (minado)
anvil --block-time 2

# Con chain ID personalizado
anvil --chain-id 1337

# Combinado
anvil --host 0.0.0.0 --port 8545 --accounts 5 --balance 10000 --block-time 2
```

### Comandos del Script

```bash
# Iniciar Anvil
./scripts/deploy.sh start

# Detener Anvil
./scripts/deploy.sh stop

# Reiniciar Anvil
./scripts/deploy.sh restart

# Setup completo
./scripts/deploy.sh full
```

## ✅ Ventajas de Foundry sobre Hardhat

1. **Velocidad**: Anvil es significativamente más rápido
2. **Rust**: Escrito en Rust, más eficiente
3. **Herramientas**: Incluye `forge`, `cast`, `anvil`
4. **Testing**: Forge es más rápido para tests
5. **Gas**: Mejor estimación de gas

## 🔍 Cuentas Generadas por Anvil

Anvil genera las mismas cuentas que Hardhat con el mnemonic de prueba:

| Índice | Dirección | Balance Inicial |
|--------|-----------|-----------------|
| 0 | 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 | 10,000 ETH |
| 1 | 0x70997970C51812dc3A010C7d01b50e0d17dc79C8 | 10,000 ETH |
| 2 | 0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC | 10,000 ETH |
| 3 | 0x90F79bf6EB2c4f870365E785982E1f101E93b906 | 10,000 ETH |
| 4 | 0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65 | 10,000 ETH |

## 🐛 Troubleshooting

### Anvil no está instalado

```bash
# Instalar Foundry
curl -L https://foundry.paradigm.xyz | bash
foundryup
```

### Puerto 8545 ocupado

```bash
# Verificar qué está usando el puerto
lsof -i :8545

# Detener proceso
kill -9 <PID>

# O usar otro puerto
anvil --port 8546
# (Necesitarás actualizar RPC_URL en .env)
```

### Anvil no responde

```bash
# Verificar logs
tail -f anvil.log

# Reiniciar
./scripts/deploy.sh restart
```

## 📚 Recursos

- [Foundry Book](https://book.getfoundry.sh/)
- [Anvil Reference](https://book.getfoundry.sh/reference/anvil/)
- [Foundry GitHub](https://github.com/foundry-rs/foundry)

---

**Nota**: SafeWallet es compatible con ambos (Hardhat y Anvil) ya que ambos usan el mismo protocolo JSON-RPC en el puerto 8545.

