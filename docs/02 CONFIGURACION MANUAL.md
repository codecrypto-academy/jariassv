# Configuración Manual del Proyecto Superfluid EUR Streaming

Este documento describe cómo configurar y levantar el proyecto manualmente sin usar el script `deploy.sh`.

## Prerrequisitos

- Node.js 18+ y npm
- Foundry (forge, anvil, cast) instalado
- Git
- Una API key de un proveedor RPC (Alchemy, Infura, o QuickNode) para hacer fork de mainnet

## Paso 1: Configurar Fork de Mainnet

### 1.1 Obtener API Key

Elige un proveedor RPC:

- **Alchemy**: https://www.alchemy.com/
  - Crea una cuenta
  - Crea una nueva App
  - Selecciona "Ethereum" como chain
  - Copia tu API Key

- **Infura**: https://www.infura.io/
  - Crea una cuenta
  - Crea un nuevo proyecto
  - Selecciona "Ethereum Mainnet"
  - Copia tu Project ID

### 1.2 Configurar Anvil con Fork

Crea un archivo `.env.anvil` en la raíz del proyecto:

```bash
# .env.anvil
ANVIL_FORK_URL=https://eth-mainnet.g.alchemy.com/v2/TU_API_KEY
# O para Infura:
# ANVIL_FORK_URL=https://mainnet.infura.io/v3/TU_PROJECT_ID
```

### 1.3 Iniciar Anvil

```bash
# Cargar la variable de entorno
source .env.anvil

# Iniciar Anvil con fork
anvil --chain-id 31337 --fork-url "$ANVIL_FORK_URL"
```

O directamente:

```bash
anvil --chain-id 31337 --fork-url "https://eth-mainnet.g.alchemy.com/v2/TU_API_KEY"
```

**Nota**: Deja Anvil corriendo en esta terminal. Abre una nueva terminal para los siguientes pasos.

## Paso 2: Desplegar el Contrato EUR

### 2.1 Configurar Variable de Entorno

```bash
export PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
```

Esta es la clave privada de la cuenta 0 de Anvil (por defecto).

### 2.2 Desplegar los Contratos (EUR y EURx)

**Nota**: El script `DeployAll.s.sol` despliega tanto el contrato EUR como crea el Super Token EURx en una sola ejecución.

```bash
cd sc
forge script script/DeployAll.s.sol:DeployAllScript \
  --rpc-url http://127.0.0.1:8545 \
  --private-key $PRIVATE_KEY \
  --broadcast
```

**Importante**: Este script requiere que Anvil esté corriendo con fork de mainnet para poder crear el EURx. Si no tienes fork activo, solo se desplegará el EUR.

### 2.3 Obtener las Direcciones de los Contratos

Después del deployment, verás en la salida algo como:

```
Euro token deployed at: 0x5FbDB2315678afecb367f032d93F642f64180aa3
EURx Super Token created at: 0x1234567890123456789012345678901234567890

=== Deployment Summary ===
Euro (EUR) address: 0x5FbDB2315678afecb367f032d93F642f64180aa3
EURx address: 0x1234567890123456789012345678901234567890
```

**Copia ambas direcciones** - las necesitarás para configurar las variables de entorno.

Alternativamente, puedes obtenerlas del archivo de broadcast:

```bash
# Buscar todas las direcciones en el archivo de broadcast
grep -oE '"contractAddress"[[:space:]]*:[[:space:]]*"0x[a-fA-F0-9]{40}"' \
  broadcast/DeployAll.s.sol/31337/run-latest.json | \
  grep -oE '0x[a-fA-F0-9]{40}'
```

La primera dirección será EUR y la segunda será EURx (si se creó exitosamente).

## Paso 3: Crear el Super Token EURx (Si no se creó automáticamente)

### 3.1 Opción A: Desde el Frontend (Recomendado)

**Nota**: Si ya creaste EURx con `DeployAll.s.sol`, puedes saltar este paso.

1. Configura las variables de entorno (ver Paso 4)
2. Inicia el servidor web (ver Paso 5)
3. Ve a la página "Create EURx" en el sidebar
4. Haz clic en "Crear EURx Super Token"
   - El componente obtendrá automáticamente el SuperTokenFactory desde el Host de Superfluid
5. Espera a que se complete la transacción
6. Copia la dirección del EURx generada

### 3.2 Opción B: Desde la Línea de Comandos

#### 3.2.1 Obtener SuperTokenFactory desde el Host

Primero, necesitamos obtener la dirección del SuperTokenFactory desde el Host de Superfluid:

```bash
# Dirección del Host de Superfluid
SUPERFLUID_HOST=0x4E583d9390082B65Bef884b629DFA426114CED6d

# Obtener el Factory desde el Host
SUPER_TOKEN_FACTORY=$(cast call $SUPERFLUID_HOST \
  "getSuperTokenFactory()(address)" \
  --rpc-url http://127.0.0.1:8545)

echo "SuperTokenFactory: $SUPER_TOKEN_FACTORY"
```

#### 3.2.2 Aprobar Tokens EUR al Factory

```bash
# Reemplaza EUR_ADDRESS con la dirección obtenida en el Paso 2
EUR_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3

# Aprobar tokens
cast send $EUR_ADDRESS \
  "approve(address,uint256)" \
  $SUPER_TOKEN_FACTORY \
  $(cast --to-wei 1000000 ether) \
  --rpc-url http://127.0.0.1:8545 \
  --private-key $PRIVATE_KEY
```

#### 3.2.3 Crear el Super Token

```bash
# Intentar con upgradability
cast send $SUPER_TOKEN_FACTORY \
  "createERC20Wrapper(address,uint8,uint8,string,string)" \
  $EUR_ADDRESS \
  18 \
  1 \
  "Super Euro" \
  "EURx" \
  --rpc-url http://127.0.0.1:8545 \
  --private-key $PRIVATE_KEY
```

Si falla, intentar sin upgradability:

```bash
cast send $SUPER_TOKEN_FACTORY \
  "createERC20Wrapper(address,uint8,string,string)" \
  $EUR_ADDRESS \
  18 \
  "Super Euro" \
  "EURx" \
  --rpc-url http://127.0.0.1:8545 \
  --private-key $PRIVATE_KEY
```

#### 3.2.4 Obtener la Dirección del EURx

Después de crear el EURx, obtener su dirección:

```bash
# Obtener desde el factory
cast call $SUPER_TOKEN_FACTORY \
  "getSuperToken(address)(address)" \
  $EUR_ADDRESS \
  --rpc-url http://127.0.0.1:8545
```

O buscar en los eventos de la transacción:

```bash
# Obtener el hash de la última transacción
TX_HASH=$(cast tx --pending --rpc-url http://127.0.0.1:8545 | head -n 1)

# Obtener el receipt y buscar la dirección
cast receipt $TX_HASH --rpc-url http://127.0.0.1:8545 | \
  grep -A 10 "logs" | \
  grep -oE '0x[a-fA-F0-9]{40}' | \
  grep -v $EUR_ADDRESS | \
  grep -v $SUPER_TOKEN_FACTORY | \
  head -n 1
```

## Paso 4: Configurar Variables de Entorno

Crea o edita el archivo `web/.env.local`:

```bash
cd web
cat > .env.local << EOF
# Superfluid EUR Streaming - Environment Variables
# Generated manually

NEXT_PUBLIC_EUR_ADDRESS=0x5FbDB2315678afecb367f032d93F642f64180aa3
NEXT_PUBLIC_EURX_ADDRESS=0x...
NEXT_PUBLIC_RPC_URL=http://127.0.0.1:8545

# Clave privada de Anvil (solo para desarrollo local)
# ⚠️  ADVERTENCIA: Esta clave es solo para desarrollo. NUNCA usar en producción.
NEXT_PUBLIC_ANVIL_PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
EOF
```

**Reemplaza los valores:**
- `NEXT_PUBLIC_EUR_ADDRESS`: La dirección del contrato EUR del Paso 2
- `NEXT_PUBLIC_EURX_ADDRESS`: La dirección del EURx del Paso 3 (o déjalo vacío si aún no lo has creado)
- `NEXT_PUBLIC_RPC_URL`: Debe ser `http://127.0.0.1:8545` (puerto por defecto de Anvil)

## Paso 5: Instalar Dependencias

### 5.1 Dependencias de Smart Contracts

```bash
cd sc
forge install
```

### 5.2 Dependencias del Frontend

```bash
cd web
npm install
```

## Paso 6: Iniciar el Servidor Web

```bash
cd web
npm run dev
```

El servidor se iniciará en `http://localhost:3000`

## Paso 7: Verificar la Configuración

1. Abre `http://localhost:3000` en tu navegador
2. Ve al Dashboard - deberías ver la información del contrato EUR
3. Si el EURx está configurado, también deberías verlo
4. Si no has creado el EURx aún, ve a "Create EURx" en el sidebar y créalo

## Resumen de Comandos

```bash
# 1. Iniciar Anvil con fork
anvil --chain-id 31337 --fork-url "https://eth-mainnet.g.alchemy.com/v2/TU_API_KEY"

# 2. En otra terminal: Desplegar EUR
export PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
cd sc
forge script script/DeployEuro.s.sol:DeployEuroScript \
  --rpc-url http://127.0.0.1:8545 \
  --private-key $PRIVATE_KEY \
  --broadcast

# 3. Configurar .env.local (ver Paso 4)

# 4. Instalar dependencias
cd sc && forge install
cd ../web && npm install

# 5. Iniciar servidor web
cd web && npm run dev
```

## Solución de Problemas

### Anvil no responde

```bash
# Verificar que Anvil esté corriendo
curl -X POST -H "Content-Type: application/json" \
  --data '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' \
  http://127.0.0.1:8545
```

### El contrato EUR no se despliega

- Verifica que Anvil esté corriendo
- Verifica que la clave privada esté configurada correctamente
- Revisa los logs de Anvil para ver errores

### No se puede crear EURx

- Verifica que el fork de mainnet esté activo
- Verifica que el contrato EUR esté desplegado
- Verifica que los tokens EUR estén aprobados al factory
- Usa el frontend para crear EURx (más confiable)

### Variables de entorno no se cargan

- Verifica que el archivo `.env.local` esté en `web/`
- Reinicia el servidor de desarrollo después de cambiar `.env.local`
- Verifica que las variables empiecen con `NEXT_PUBLIC_`

## Notas Importantes

1. **Fork de Mainnet**: Es necesario para que los contratos de Superfluid estén disponibles
2. **Clave Privada**: La clave por defecto de Anvil es solo para desarrollo local. NUNCA la uses en producción
3. **Puerto de Anvil**: El puerto por defecto es 8545. Si usas otro, actualiza `NEXT_PUBLIC_RPC_URL`
4. **EURx**: Es más confiable crearlo desde el frontend que desde la línea de comandos

