# Scripts de Deployment

## deploy.sh

Script completo de deployment que automatiza todo el proceso de configuración y despliegue del proyecto Superfluid EUR Streaming.

### Funcionalidades

1. **Validación/Reinicio de Anvil**
   - Verifica si Anvil está corriendo en el puerto 8545
   - Si no está corriendo, lo inicia automáticamente
   - Soporta fork de mainnet (si se configura `ANVIL_FORK_URL`)

2. **Deployment de Contratos**
   - Despliega el contrato EUR usando Foundry
   - Extrae automáticamente la dirección del contrato desplegado

3. **Configuración de Variables de Entorno**
   - Crea/actualiza el archivo `.env.local` en `web/`
   - Configura `NEXT_PUBLIC_EUR_ADDRESS`
   - Configura `NEXT_PUBLIC_RPC_URL`
   - Actualiza `web/src/config/web3.ts` con la dirección del contrato

4. **Instalación de Dependencias**
   - Verifica e instala dependencias de npm si es necesario

5. **Inicio del Proyecto Web** (opcional)
   - Puede iniciar automáticamente el servidor de desarrollo de Next.js

### Uso

#### Uso Básico

```bash
./scripts/deploy.sh
```

Este comando:
- Verifica/inicia Anvil
- Despliega el contrato EUR
- Configura las variables de entorno
- Instala dependencias si es necesario
- Muestra un resumen del deployment

#### Iniciar Web Automáticamente

```bash
./scripts/deploy.sh --start-web
# o
./scripts/deploy.sh -w
```

Este comando hace todo lo anterior y además inicia el servidor web de Next.js.

### Variables de Entorno Opcionales

Puedes configurar estas variables antes de ejecutar el script:

```bash
# URL para fork de mainnet (opcional)
export ANVIL_FORK_URL="https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY"

# Clave privada para deployment (por defecto usa la de Anvil)
export PRIVATE_KEY="0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
```

### Requisitos Previos

1. **Foundry instalado**
   ```bash
   curl -L https://foundry.paradigm.xyz | bash
   foundryup
   ```

2. **Anvil disponible** (viene con Foundry)

3. **Node.js y npm** instalados

4. **Dependencias de Foundry instaladas**
   ```bash
   cd sc
   forge install
   ```

### Salida del Script

El script muestra información detallada durante la ejecución:

- `[INFO]` - Información general
- `[SUCCESS]` - Operaciones exitosas
- `[WARNING]` - Advertencias
- `[ERROR]` - Errores

### Archivos Generados/Modificados

- `web/.env.local` - Variables de entorno
- `web/src/config/web3.ts` - Configuración de direcciones de contratos
- `sc/broadcast/` - Archivos de deployment de Foundry

### Solución de Problemas

#### Anvil no inicia
- Verifica que el puerto 8545 no esté en uso
- Revisa los logs en `/tmp/anvil.log`

#### No se puede extraer la dirección del contrato
- Verifica que el deployment fue exitoso
- Revisa el output del comando `forge script`
- Verifica que Foundry esté correctamente configurado

#### El servidor web no inicia
- Verifica que las dependencias estén instaladas: `cd web && npm install`
- Verifica que el puerto 3000 no esté en uso
- Revisa los logs de Next.js

### Ejemplo de Ejecución Completa

```bash
# 1. Configurar fork de mainnet (opcional)
export ANVIL_FORK_URL="https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY"

# 2. Ejecutar deployment completo
./scripts/deploy.sh --start-web

# 3. El script:
#    - Inicia Anvil con fork
#    - Despliega EUR contract
#    - Configura .env.local
#    - Inicia servidor web en http://localhost:3000
```

### Notas

- El script usa la clave privada por defecto de Anvil si no se especifica otra
- El script asume que estás en la raíz del proyecto
- Los logs de Anvil se guardan en `/tmp/anvil.log`
- El script es idempotente: puedes ejecutarlo múltiples veces de forma segura

