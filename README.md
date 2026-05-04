# Solana Token Swap

Aplicación web (Next.js) y programa on-chain (Anchor) para operar un mercado de intercambio entre dos tokens SPL: precio y comisiones configurables, liquidez custodiada en cuentas derivadas del programa (PDAs / vaults).

## Contenido del repositorio

| Ruta | Rol |
|------|-----|
| `swap/` | Crate Anchor del programa, artefactos de compilación, scripts de despliegue e inicialización de mercado |
| `frontend/` | Cliente web: conexión de wallet, invocación al programa mediante IDL y UI de swap / administración |

## Requisitos

- [Solana CLI](https://docs.solana.com/cli/install-solana-cli-tools) y herramienta SPL Token (`spl-token`)
- [Rust](https://rustup.rs/) y toolchain SBF acorde a la versión de Solana instalada
- Node.js 18 o superior y gestor de paquetes Yarn
- (Opcional) [Anchor](https://www.anchor-lang.com/docs/installation) compatible con la versión indicada en `swap/Anchor.toml`, para pruebas o regeneración de IDL

La compilación del binario del programa puede requerir una versión concreta de platform-tools; el repositorio documenta el enfoque en `swap/build.sh`.

## Identidad del programa y coherencia con el cliente

El identificador on-chain del programa debe ser **único por despliegue** y estar alineado en:

- El keypair de programa usado en el despliegue (por ejemplo `swap/target/deploy/swap-keypair.json`, si aplica a su flujo)
- `swap/Anchor.toml` (sección `[programs.<cluster>]`)
- Campo `address` del IDL consumido por el frontend (`frontend/idl/solana_swap.json`)
- Constante o variable de entorno del frontend (`frontend/lib/anchor.ts`, `NEXT_PUBLIC_PROGRAM_ID`)

Tras generar o elegir un keypair de programa, puede obtener la dirección pública con:

```bash
solana address -k <ruta-al-keypair-del-programa>
```

**Recomendación:** en entornos distintos de desarrollo local, genere sus propios keypairs y no reutilice material criptográfico de ejemplo con fines de producción.

## Puesta en marcha (red local)

### 1. Validador

Ejecute un validador de pruebas en una sesión dedicada y manténgala en ejecución mientras trabaje contra la red local.

```bash
solana-test-validator
```

### 2. Despliegue del programa

En otra sesión de terminal, desde el directorio del programa:

```bash
cd swap
./deploy.sh
```

El script comprueba conectividad con el RPC local, ajusta la configuración de la CLI, fondea la wallet de despliegue, compila el artefacto SBF y ejecuta el despliegue. Asegúrese de que el RPC local coincida con el configurado en sus scripts y en el frontend.

Despliegue manual alternativo (ajuste rutas y cluster según su entorno):

```bash
cd swap
./build.sh
solana program deploy target/deploy/<nombre-del-binario>.so --program-id <ruta-o-keypair-del-programa>
```

### 3. Mercado y tokens de prueba

```bash
cd swap
./setup-market.sh
```

Crea mints SPL de prueba, cuentas de token, inicializa el mercado en cadena y deposita liquidez inicial. Los identificadores útiles suelen volcarse a un fichero local (por ejemplo `swap/.market-data`); dicho fichero debe tratarse como dato de entorno local y **no** versionarse si contiene configuración propia.

### 4. Cliente web

```bash
cd frontend
./start.sh
```

O, de forma equivalente:

```bash
cd frontend
yarn install
yarn dev
```

Configure `NEXT_PUBLIC_SOLANA_RPC_URL` (y, si procede, `NEXT_PUBLIC_PROGRAM_ID`) en `.env.local` para que apunten al mismo cluster y programa que utiliza la CLI y la wallet del navegador.

### 5. Wallet del navegador

Configure la extensión o wallet para usar el **mismo RPC y cluster** que el frontend. Si la wallet del navegador no es la misma que la de la CLI, transfiera SOL y tokens de prueba desde la cuenta con fondos hacia la dirección pública de la wallet conectada (montos de ejemplo a su criterio).

### 6. Uso de la interfaz

1. Conecte la wallet.
2. En la vista de intercambio, introduzca las direcciones de mint de los dos tokens asociados al mercado desplegado (obtenidas del paso de inicialización o de su registro local).
3. Seleccione dirección del swap, cantidad de entrada y tolerancia de slippage.
4. Confirme la transacción en la wallet.

La sección de administración expone operaciones restringidas a la autoridad del mercado (según la lógica on-chain).

## Variables de entorno (frontend)

| Variable | Uso |
|----------|-----|
| `NEXT_PUBLIC_SOLANA_RPC_URL` | URL del endpoint RPC (debe coincidir con el cluster donde está desplegado el programa) |
| `NEXT_PUBLIC_PROGRAM_ID` | Dirección pública del programa; debe coincidir con el IDL y el despliegue |

No incluya claves privadas ni secretos en variables con prefijo `NEXT_PUBLIC_` (se exponen al navegador).

## Scripts en `swap/`

| Artefacto | Descripción |
|-----------|-------------|
| `deploy.sh` | Flujo automatizado de despliegue contra el entorno local configurado en el script |
| `build.sh` | Compilación del programa para SBF |
| `setup-market.sh` | Creación de tokens de prueba, inicialización de mercado y aportación de liquidez |
| `init-market.ts` | Inicialización on-chain del mercado; parámetros vía variables de entorno (mints, RPC, etc.) |

## Compilación de producción del frontend

```bash
cd frontend
yarn build
yarn start
```

## Notas de implementación

- El IDL del cliente está en formato compatible con **Anchor JS 0.31.x** (metadatos, discriminadores, sección `types`). Si regenera el IDL desde Anchor, vuelva a sincronizar el campo `address` y las definiciones con el programa desplegado.
- El botón de conexión de wallet se carga en el cliente sin SSR para evitar discrepancias de hidratación con Next.js.

## Seguridad y buenas prácticas

- No commitee keypairs ni ficheros `.env` con secretos.
- Revise `.gitignore` antes de publicar el repositorio.
- Para redes públicas (testnet / mainnet), use procesos de despliegue y claves acordes a su política de seguridad.

## Licencia

Indique aquí la licencia aplicable al proyecto.
