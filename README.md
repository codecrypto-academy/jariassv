# Subastas on-chain (Solana + Anchor)

Proyecto de **subastas con estado en cadena** implementado como programa [Anchor](https://www.anchor-lang.com/) sobre Solana. El flujo cubre el ciclo completo: creación de la subasta, apertura de la ventana de pujas, registro de ofertas en cuentas dedicadas y cierre formal al vencer el plazo.

El repositorio incluye **tests de integración en TypeScript** y una **aplicación web** (React + Vite) orientada a demostración y operación manual con cartera **Phantom**, reutilizando el mismo IDL que el programa desplegado.

## Alcance y modelo

- **Subasta**: cuenta PDA indexada por identificador numérico; almacena metadatos (nombre, descripción), importe mínimo, ventana temporal (`fecha_inicio` / `fecha_fin`), estado y datos del postor líder.
- **Puja**: cuenta PDA por subasta, postor e identificador de puja; conserva importe, marca de tiempo y clave del postor para consulta y auditoría on-chain.
- **Estados**: creada → en curso → finalizada, con comprobaciones explícitas en el programa para evitar pujas fuera de ventana o por debajo del mínimo / mejor oferta vigente.

## Contenido del workspace

```
subastas/
├── programs/subastas/     # Programa Anchor (Rust)
├── tests/subastas.ts      # Suite Mocha / cliente Anchor TS
├── web/                   # UI: React, Vite, wallet adapter (Phantom)
├── Anchor.toml
├── Cargo.toml             # Workspace + metadata de tools Solana
└── migrations/
```

**Program ID** (según `declare_id!` y despliegue local habitual): `DDzK9TJccscemdYs1wBisKNevMuNCj4MBiF9KnkPq9Jw`. Debe coincidir con el despliegue activo y con el campo `address` del IDL consumido por la web.

## Requisitos

| Herramienta | Rol |
|-------------|-----|
| [Rust](https://rustup.rs/) | Compilación del programa BPF |
| [Solana CLI](https://docs.solanalabs.com/cli/install) | Validador local, claves y despliegue |
| [Anchor](https://www.anchor-lang.com/docs/installation) **0.32.1** (alinear con `Anchor.toml`) | Build, cliente y tests |
| **Node.js** + **Yarn** | Tests TS y aplicación web |

Comprobación rápida de versiones:

```bash
rustc --version
solana --version
anchor --version   # debe coincidir con [toolchain].anchor_version en Anchor.toml
node --version
yarn --version
```

### Herramientas SBF (`cargo-build-sbf`)

El workspace declara **`tools-version = "v1.52"`** en `Cargo.toml` para alinear las *platform-tools* con la edición de Rust esperada y evitar fallos de tipo `edition2024` con toolchains antiguas. La primera ejecución de `anchor build` puede solicitar descarga de herramientas; requiere acceso a red.

## Inicio rápido (localnet)

### 1. Validador local

Terminal A:

```bash
cd subastas
solana-test-validator
```

Terminal B:

```bash
solana config set --url localhost
```

La wallet por defecto suele ser `~/.config/solana/id.json`. Para fondos de prueba:

```bash
solana address
solana airdrop 2
```

### 2. Compilar y desplegar

```bash
cd subastas
anchor build
anchor deploy
```

Si `CARGO_TARGET_DIR` apunta fuera del proyecto y falla la resolución del artefacto `.so`:

```bash
env -u CARGO_TARGET_DIR anchor build
env -u CARGO_TARGET_DIR anchor deploy
```

### 3. Tests

Flujo completo (validador, despliegue y tests):

```bash
cd subastas
anchor test
```

Con el validador ya en ejecución:

```bash
cd subastas
yarn install
yarn test
```

## Interfaz web (`web/`)

La interfaz permite crear subastas, iniciarlas y finalizarlas según reglas on-chain, enviar pujas con la cartera conectada y visualizar **catálogo en tarjetas** (rejilla de **dos columnas**, adaptable a una en pantallas estrechas), detalle de la selección, **historial de transacciones** y **tabla de pujas** leídas de la cadena (incluye rutas de respaldo cuando el RPC limita `getProgramAccounts`).

1. Despliega el programa en la **misma red** que elijas en la UI (localhost o devnet).
2. Tras cambios en el programa, regenera el IDL y sincronízalo con la web:

```bash
cd subastas
anchor build
cd web
yarn sync-idl
```

3. Arranque en desarrollo:

```bash
cd subastas/web
yarn install
yarn dev
```

Abre la URL que indique Vite (habitualmente `http://localhost:5173`), conecta **Phantom** y alinea la red (**Localhost** o **Devnet**) con el clúster del validador o del RPC.

En **localhost**, Phantom debe poder alcanzar el RPC (por ejemplo `http://127.0.0.1:8899`), según la configuración de red de la extensión.

## Material pedagógico

Los conceptos y ejercicios asociados al módulo viven en **`../subasta_doc.md`** (directorio padre del workspace `subastas/`).

## Solución de problemas

| Síntoma | Acción sugerida |
|---------|-----------------|
| Errores `edition2024` / parseo de crates | Mantener `Cargo.toml` con `[workspace.metadata.solana]`; actualizar CLI Agave / tools si procede |
| Validador: no localiza `subastas.so` | Evitar `CARGO_TARGET_DIR` externo o asegurar artefactos bajo `target/deploy/` |
| Tests o web: cuenta no encontrada | Misma RPC y cluster; mismo program ID; IDL actualizado (`yarn sync-idl`) |
| Web: `buffer` externalized / `Transport` / pantalla en blanco | El proyecto usa `vite-plugin-node-polyfills` y Phantom; tras cambios de deps: `rm -rf node_modules/.vite && yarn dev` |

---

## Flujo de negocio on-chain (resumen)

1. **`crear_subasta`** → estado *creada* (0).
2. **`iniciar_subasta`** → estado *en curso* (1); habilita pujas.
3. **`crear_puja`** durante la ventana (timestamp de la puja estrictamente anterior a `fecha_fin`) y cumpliendo las reglas de importe.
4. **`finalizar_subasta`** con `ts` ≥ `fecha_fin` → estado *finalizada* (2).
