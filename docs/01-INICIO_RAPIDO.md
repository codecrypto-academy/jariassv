# 🚀 Inicio Rápido - SafeWallet

Guía rápida para comenzar a desarrollar con SafeWallet.

## ⚡ Setup Rápido (5 minutos)

### 1. Instalar Dependencias
```bash
npm install
```

### 2. Iniciar Blockchain Local (Anvil/Foundry)
```bash
# Opción 1: Usar el script de deployment (recomendado)
./scripts/deploy.sh full

# Opción 2: Manualmente con Anvil
anvil --host 0.0.0.0 --port 8545
```

### 3. Construir la Extensión
```bash
npm run build
```

### 4. Cargar en Chrome
1. Abre `chrome://extensions/`
2. Activa "Modo de desarrollador"
3. Haz clic en "Cargar extensión sin empaquetar"
4. Selecciona la carpeta `dist/`

### 5. Configurar Wallet
1. Abre la extensión (clic en el ícono)
2. Ingresa el mnemonic de prueba:
   ```
   test test test test test test test test test test test junk
   ```
3. Haz clic en "Cargar Wallet"

### 6. Probar la Wallet
Abre `test.html` en tu navegador y prueba todas las funcionalidades.

## 📋 Comandos Útiles

```bash
# Desarrollo con hot reload
npm run dev

# Construir para producción
npm run build

# Linter
npm run lint

# Script de deployment (Anvil + Build)
./scripts/deploy.sh full

# Solo iniciar Anvil
./scripts/deploy.sh start

# Detener Anvil
./scripts/deploy.sh stop

# Reiniciar Anvil
./scripts/deploy.sh restart
```

## 🔧 Configuración de Variables

El script `deploy.sh` crea automáticamente un archivo `.env` con:

```env
RPC_URL=http://localhost:8545
CHAIN_ID=31337
NETWORK_NAME=Anvil Local
MNEMONIC=test test test test test test test test test test test junk
NUM_ACCOUNTS=5
```

Puedes modificar estos valores según necesites.

## 📝 Estructura de Archivos Clave

- `src/background.ts` - Service Worker (maneja RPC y firma)
- `src/inject.ts` - Provider EIP-1193 (window.safewallet)
- `src/content-script.ts` - Relay de mensajes
- `src/App.tsx` - Popup principal
- `src/Connect.tsx` - Página de conexión
- `src/Notification.tsx` - Página de confirmación

## 🐛 Debugging

### Ver logs del Service Worker
1. Ve a `chrome://extensions/`
2. Encuentra SafeWallet
3. Haz clic en "service worker"
4. Se abrirá la consola del background

### Ver logs del Popup
1. Abre el popup de la extensión
2. Click derecho → "Inspeccionar"
3. Ve a la pestaña Console

### Ver logs de Notification/Connect
1. Abre la ventana de confirmación/conexión
2. Click derecho → "Inspeccionar"
3. Ve a la pestaña Console

### Ver Storage
En la consola del service worker:
```javascript
chrome.storage.local.get(null, console.log)
```

### Limpiar Storage
```javascript
chrome.storage.local.clear()
```

## ✅ Checklist de Desarrollo

- [ ] Dependencias instaladas (`npm install`)
- [ ] Anvil corriendo (`anvil` o `./scripts/deploy.sh start`)
- [ ] Extensión construida (`npm run build`)
- [ ] Extensión cargada en Chrome
- [ ] Wallet configurada con mnemonic de prueba
- [ ] test.html probado y funcionando

## 📚 Siguiente Paso

Lee la [documentación completa](./05-TAREA_PARA_ESTUDIANTE.md) para entender:
- Arquitectura detallada
- Todos los métodos RPC implementados
- Flujos completos de comunicación
- Testing y debugging avanzado

---

**¡Listo para desarrollar! 🚀**

