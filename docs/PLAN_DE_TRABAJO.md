# 📋 PLAN DE TRABAJO - SafeWallet Chrome Extension

Este documento describe el plan de trabajo detallado para desarrollar la extensión SafeWallet, con commits específicos para cada etapa.

---

## 🎯 Estrategia de Commits

### Convención de Nombres de Commits
```
feat: [Fase X] Descripción breve
fix: Corrección de bug
docs: Actualización de documentación
refactor: Refactorización de código
test: Agregar o modificar tests
```

### Estructura de Commits por Fase
Cada fase debe tener:
1. Commit inicial: `feat: [Fase X] Inicio de fase`
2. Commits intermedios: Para cada tarea completada
3. Commit final: `feat: [Fase X] Completado - Descripción del entregable`

---

## 📦 ETAPA 1: Setup Inicial del Proyecto

**Duración estimada:** 2-3 horas  
**Fecha objetivo:** Día 1

### Tareas:
1. ✅ Inicializar proyecto con Vite + React + TypeScript
2. ✅ Configurar estructura de carpetas
3. ✅ Instalar dependencias (ethers, react, typescript, vite)
4. ✅ Configurar vite.config.ts para múltiples entry points
5. ✅ Crear archivo manifest.ts básico
6. ✅ Configurar TypeScript (tsconfig.json)
7. ✅ Configurar scripts de npm (build, dev)

### Commits Sugeridos:

```bash
# Commit 1: Inicialización del proyecto
git commit -m "feat: [Fase 1] Inicio - Inicializar proyecto Vite + React + TypeScript"

# Commit 2: Estructura de carpetas
git commit -m "feat: [Fase 1] Crear estructura de carpetas (src/, public/, dist/)"

# Commit 3: Dependencias
git commit -m "feat: [Fase 1] Instalar dependencias (ethers, react, @types/chrome)"

# Commit 4: Configuración Vite
git commit -m "feat: [Fase 1] Configurar vite.config.ts para múltiples entry points"

# Commit 5: Manifest TypeScript
git commit -m "feat: [Fase 1] Crear manifest.ts con configuración básica Manifest V3"

# Commit 6: TypeScript config
git commit -m "feat: [Fase 1] Configurar tsconfig.json y scripts npm"

# Commit 7: Finalización de fase
git commit -m "feat: [Fase 1] Completado - Proyecto compila con npm run build"
```

### Criterios de Aceptación:
- ✅ `npm install` ejecuta sin errores
- ✅ `npm run build` genera carpeta `dist/` con archivos
- ✅ Estructura de carpetas correcta según especificación
- ✅ manifest.ts compila sin errores

### Verificación:
```bash
npm run build
# Verificar que dist/ contiene los archivos esperados
```

---

## 📦 ETAPA 2: UI Básica del Popup

**Duración estimada:** 4-5 horas  
**Fecha objetivo:** Día 1-2

### Tareas:
1. ✅ Crear index.html para popup
2. ✅ Crear App.tsx con formulario de mnemonic
3. ✅ Implementar derivación de cuentas HD (delegado al background)
4. ✅ Crear componente para mostrar lista de cuentas
5. ✅ Implementar cambio de cuenta (dropdown)
6. ✅ Mostrar balance básico (placeholder por ahora)
7. ✅ Crear App.css con estilos básicos
8. ✅ Configurar main.tsx como entry point

### Commits Sugeridos:

```bash
# Commit 1: Inicio de fase
git commit -m "feat: [Fase 2] Inicio - Crear estructura UI básica del popup"

# Commit 2: HTML del popup
git commit -m "feat: [Fase 2] Crear index.html con estructura del popup"

# Commit 3: Componente principal
git commit -m "feat: [Fase 2] Crear App.tsx con formulario de mnemonic"

# Commit 4: Entry point
git commit -m "feat: [Fase 2] Configurar main.tsx como entry point de React"

# Commit 5: UI de cuentas
git commit -m "feat: [Fase 2] Implementar lista y selector de cuentas"

# Commit 6: Comunicación con background
git commit -m "feat: [Fase 2] Implementar sendRPCToBackground helper"

# Commit 7: Estilos
git commit -m "feat: [Fase 2] Crear App.css con estilos básicos"

# Commit 8: Finalización
git commit -m "feat: [Fase 2] Completado - Popup muestra formulario y estructura básica"
```

### Criterios de Aceptación:
- ✅ Popup se abre al hacer click en el ícono de extensión
- ✅ Formulario de mnemonic se muestra correctamente
- ✅ UI es responsive y visualmente clara
- ✅ No hay errores en consola del popup

### Verificación:
```bash
npm run build
# Cargar extensión en Chrome
# Verificar que popup se abre correctamente
```

---

## 📦 ETAPA 3: Provider EIP-1193 (window.safewallet)

**Duración estimada:** 6-8 horas  
**Fecha objetivo:** Día 2-3

### Tareas:
1. ✅ Crear src/inject.ts con window.safewallet
2. ✅ Implementar método request()
3. ✅ Implementar on() y removeListener()
4. ✅ Implementar comunicación con postMessage
5. ✅ Crear src/content-script.ts como relay
6. ✅ Configurar inyección de inject.js en páginas
7. ✅ Implementar EIP-6963 (provider discovery)

### Commits Sugeridos:

```bash
# Commit 1: Inicio de fase
git commit -m "feat: [Fase 3] Inicio - Implementar provider EIP-1193"

# Commit 2: Inject script
git commit -m "feat: [Fase 3] Crear inject.ts con window.safewallet y método request()"

# Commit 3: Event listeners
git commit -m "feat: [Fase 3] Implementar on() y removeListener() para eventos"

# Commit 4: Content script
git commit -m "feat: [Fase 3] Crear content-script.ts como relay de mensajes"

# Commit 5: Comunicación postMessage
git commit -m "feat: [Fase 3] Implementar comunicación página ↔ content-script ↔ background"

# Commit 6: EIP-6963
git commit -m "feat: [Fase 3] Implementar EIP-6963 provider discovery"

# Commit 7: Configuración manifest
git commit -m "feat: [Fase 3] Configurar manifest para inyectar scripts en todas las páginas"

# Commit 8: Finalización
git commit -m "feat: [Fase 3] Completado - window.safewallet disponible en páginas web"
```

### Criterios de Aceptación:
- ✅ `window.safewallet` existe en consola de página web
- ✅ `window.safewallet.request()` no lanza errores
- ✅ EIP-6963 anuncia el provider correctamente
- ✅ Content script se inyecta automáticamente

### Verificación:
```javascript
// En consola de cualquier página web:
console.log(window.safewallet)
window.safewallet.request({ method: 'eth_chainId' })
```

---

## 📦 ETAPA 4: Background Service Worker Básico

**Duración estimada:** 8-10 horas  
**Fecha objetivo:** Día 3-4

### Tareas:
1. ✅ Crear src/background.ts como service worker
2. ✅ Implementar handleRPCRequest()
3. ✅ Implementar wallet_deriveAccounts con ethers
4. ✅ Implementar eth_requestAccounts
5. ✅ Implementar eth_accounts
6. ✅ Implementar eth_chainId
7. ✅ Implementar eth_getBalance con ethers
8. ✅ Configurar persistencia con chrome.storage.local

### Commits Sugeridos:

```bash
# Commit 1: Inicio de fase
git commit -m "feat: [Fase 4] Inicio - Crear background service worker"

# Commit 2: Estructura básica
git commit -m "feat: [Fase 4] Crear background.ts con listener de mensajes"

# Commit 3: Handler RPC
git commit -m "feat: [Fase 4] Implementar handleRPCRequest() con routing de métodos"

# Commit 4: Derivación de cuentas
git commit -m "feat: [Fase 4] Implementar wallet_deriveAccounts con ethers HD wallets"

# Commit 5: Métodos básicos
git commit -m "feat: [Fase 4] Implementar eth_accounts, eth_chainId, eth_getBalance"

# Commit 6: Request accounts
git commit -m "feat: [Fase 4] Implementar eth_requestAccounts básico"

# Commit 7: Storage
git commit -m "feat: [Fase 4] Implementar persistencia con chrome.storage.local"

# Commit 8: Integración con popup
git commit -m "feat: [Fase 4] Conectar App.tsx con background para derivar cuentas"

# Commit 9: Finalización
git commit -m "feat: [Fase 4] Completado - Métodos RPC básicos funcionando"
```

### Criterios de Aceptación:
- ✅ background.ts recibe mensajes del popup
- ✅ wallet_deriveAccounts deriva 5 cuentas correctamente
- ✅ eth_getBalance obtiene balances desde Hardhat
- ✅ Storage guarda y recupera mnemonic correctamente

### Verificación:
```bash
# Abrir popup, ingresar mnemonic, verificar que se derivan 5 cuentas
# Verificar storage: chrome.storage.local.get(null, console.log)
```

---

## 📦 ETAPA 5: Páginas Independientes (Connect y Notification)

**Duración estimada:** 12-15 horas  
**Fecha objetivo:** Día 4-6

### Tareas:
1. ✅ Crear connect.html y Connect.tsx
2. ✅ Crear notification.html y Notification.tsx
3. ✅ Implementar sistema de queue (pendingApprovals, pendingConnections)
4. ✅ Implementar requestUserConnection() en background
5. ✅ Implementar requestUserApprovalAndSign() en background
6. ✅ Conectar Connect.tsx con background
7. ✅ Conectar Notification.tsx con background
8. ✅ Implementar eth_sendTransaction con firma en background
9. ✅ Actualizar eth_requestAccounts para usar connect.html

### Commits Sugeridos:

```bash
# Commit 1: Inicio de fase
git commit -m "feat: [Fase 5] Inicio - Crear páginas independientes para conexión y confirmación"

# Commit 2: Connect UI
git commit -m "feat: [Fase 5] Crear connect.html y Connect.tsx con UI de selección de cuentas"

# Commit 3: Notification UI
git commit -m "feat: [Fase 5] Crear notification.html y Notification.tsx con UI de confirmación"

# Commit 4: Sistema de queue
git commit -m "feat: [Fase 5] Implementar sistema de queue para solicitudes pendientes"

# Commit 5: Request connection
git commit -m "feat: [Fase 5] Implementar requestUserConnection() con apertura de connect.html"

# Commit 6: Request approval
git commit -m "feat: [Fase 5] Implementar requestUserApprovalAndSign() con apertura de notification.html"

# Commit 7: Handlers de respuesta
git commit -m "feat: [Fase 5] Implementar CONNECT_RESPONSE y SIGN_RESPONSE handlers"

# Commit 8: Firma de transacciones
git commit -m "feat: [Fase 5] Implementar firma de transacciones con ethers en background"

# Commit 9: Integración eth_sendTransaction
git commit -m "feat: [Fase 5] Implementar eth_sendTransaction completo con aprobación y firma"

# Commit 10: Integración eth_requestAccounts
git commit -m "feat: [Fase 5] Actualizar eth_requestAccounts para usar connect.html"

# Commit 11: Finalización
git commit -m "feat: [Fase 5] Completado - Conexión y transacciones con UI independiente"
```

### Criterios de Aceptación:
- ✅ connect.html se abre automáticamente al llamar eth_requestAccounts
- ✅ notification.html se abre automáticamente al llamar eth_sendTransaction
- ✅ Usuario puede aprobar/rechazar transacciones
- ✅ Transacciones se firman y envían correctamente

### Verificación:
```javascript
// En página web:
await window.safewallet.request({ method: 'eth_requestAccounts' })
// Debe abrirse connect.html

await window.safewallet.request({ 
  method: 'eth_sendTransaction', 
  params: [{ to: '0x...', value: '0x0' }] 
})
// Debe abrirse notification.html y después enviar TX
```

---

## 📦 ETAPA 6: Firma EIP-712

**Duración estimada:** 3-4 horas  
**Fecha objetivo:** Día 6-7

### Tareas:
1. ✅ Implementar eth_signTypedData_v4 en background
2. ✅ Actualizar Notification.tsx para mostrar datos EIP-712
3. ✅ Formatear y mostrar JSON estructurado en UI
4. ✅ Integrar wallet.signTypedData() con ethers

### Commits Sugeridos:

```bash
# Commit 1: Inicio de fase
git commit -m "feat: [Fase 6] Inicio - Implementar firma EIP-712"

# Commit 2: Handler en background
git commit -m "feat: [Fase 6] Implementar eth_signTypedData_v4 en background.ts"

# Commit 3: UI para EIP-712
git commit -m "feat: [Fase 6] Actualizar Notification.tsx para mostrar datos estructurados"

# Commit 4: Formateo JSON
git commit -m "feat: [Fase 6] Implementar formateo y visualización de typed data"

# Commit 5: Firma con ethers
git commit -m "feat: [Fase 6] Integrar wallet.signTypedData() con ethers v6"

# Commit 6: Finalización
git commit -m "feat: [Fase 6] Completado - Firma EIP-712 funcionando correctamente"
```

### Criterios de Aceptación:
- ✅ eth_signTypedData_v4 retorna firma válida
- ✅ UI muestra domain, types y message formateados
- ✅ Firma es compatible con verificadores EIP-712

### Verificación:
```javascript
// Probar con test.html
const signature = await window.safewallet.request({
  method: 'eth_signTypedData_v4',
  params: [account, JSON.stringify(typedData)]
})
```

---

## 📦 ETAPA 7: Eventos y Sincronización

**Duración estimada:** 4-5 horas  
**Fecha objetivo:** Día 7-8

### Tareas:
1. ✅ Implementar accountsChanged event
2. ✅ Implementar chainChanged event
3. ✅ Configurar chrome.storage.onChanged listener
4. ✅ Emitir eventos a todas las pestañas
5. ✅ Actualizar inject.ts para manejar eventos
6. ✅ Actualizar content-script.ts para reenviar eventos

### Commits Sugeridos:

```bash
# Commit 1: Inicio de fase
git commit -m "feat: [Fase 7] Inicio - Implementar eventos y sincronización"

# Commit 2: Storage listener
git commit -m "feat: [Fase 7] Configurar chrome.storage.onChanged listener en background"

# Commit 3: Accounts changed
git commit -m "feat: [Fase 7] Implementar accountsChanged event emisor"

# Commit 4: Chain changed
git commit -m "feat: [Fase 7] Implementar chainChanged event emisor"

# Commit 5: Broadcast a pestañas
git commit -m "feat: [Fase 7] Implementar emisión de eventos a todas las pestañas"

# Commit 6: Recepción en inject
git commit -m "feat: [Fase 7] Actualizar inject.ts para recibir y emitir eventos"

# Commit 7: Relay en content-script
git commit -m "feat: [Fase 7] Actualizar content-script.ts para reenviar eventos"

# Commit 8: Cambio de cuenta en popup
git commit -m "feat: [Fase 7] Actualizar App.tsx para emitir accountsChanged al cambiar cuenta"

# Commit 9: Finalización
git commit -m "feat: [Fase 7] Completado - Eventos sincronizados entre popup y dApps"
```

### Criterios de Aceptación:
- ✅ Al cambiar cuenta en popup, dApps reciben accountsChanged
- ✅ Al cambiar red en popup, dApps reciben chainChanged
- ✅ Eventos funcionan en múltiples pestañas simultáneas

### Verificación:
```javascript
// En test.html:
window.safewallet.on('accountsChanged', (accounts) => {
  console.log('Accounts changed:', accounts)
})

// Cambiar cuenta en popup, verificar que se dispara el evento
```

---

## 📦 ETAPA 8: Features Avanzadas

**Duración estimada:** 6-8 horas  
**Fecha objetivo:** Día 8-9

### Tareas:
1. ✅ Implementar transferencias entre cuentas en App.tsx
2. ✅ Implementar reset wallet (limpiar storage)
3. ✅ Implementar badge contador en background
4. ✅ Implementar notificaciones Chrome
5. ✅ Implementar historial de logs persistente
6. ✅ Implementar auto-carga de wallet desde storage
7. ✅ Implementar cambio de red (wallet_switchEthereumChain)

### Commits Sugeridos:

```bash
# Commit 1: Inicio de fase
git commit -m "feat: [Fase 8] Inicio - Implementar features avanzadas"

# Commit 2: Transferencias internas
git commit -m "feat: [Fase 8] Implementar transferencias entre cuentas de la wallet"

# Commit 3: Reset wallet
git commit -m "feat: [Fase 8] Implementar reset wallet con limpieza de storage"

# Commit 4: Badge contador
git commit -m "feat: [Fase 8] Implementar badge contador de solicitudes pendientes"

# Commit 5: Notificaciones
git commit -m "feat: [Fase 8] Implementar notificaciones Chrome para solicitudes"

# Commit 6: Historial de logs
git commit -m "feat: [Fase 8] Implementar historial de logs persistente en App.tsx"

# Commit 7: Auto-carga
git commit -m "feat: [Fase 8] Implementar auto-carga de wallet desde storage al iniciar"

# Commit 8: Cambio de red
git commit -m "feat: [Fase 8] Implementar wallet_switchEthereumChain con soporte Sepolia"

# Commit 9: Finalización
git commit -m "feat: [Fase 8] Completado - Todas las 36 especificaciones implementadas"
```

### Criterios de Aceptación:
- ✅ Transferencias entre cuentas funcionan correctamente
- ✅ Reset wallet limpia storage y restaura formulario
- ✅ Badge muestra número de solicitudes pendientes
- ✅ Wallet se carga automáticamente al abrir popup

### Verificación:
```bash
# Probar cada feature manualmente
# Verificar que todas las especificaciones funcionan
```

---

## 📦 ETAPA 9: Testing y Debugging

**Duración estimada:** 4-6 horas  
**Fecha objetivo:** Día 9-10

### Tareas:
1. ✅ Crear test.html completo
2. ✅ Probar todos los casos de uso del documento
3. ✅ Verificar persistencia entre sesiones
4. ✅ Probar con Hardhat local
5. ✅ Probar con Sepolia testnet
6. ✅ Implementar manejo de errores robusto
7. ✅ Agregar logs detallados en todos los componentes

### Commits Sugeridos:

```bash
# Commit 1: Inicio de fase
git commit -m "feat: [Fase 9] Inicio - Testing y debugging"

# Commit 2: Test HTML
git commit -m "feat: [Fase 9] Crear test.html completo con todos los casos de uso"

# Commit 3: Tests manuales
git commit -m "test: [Fase 9] Probar inicialización, conexión y transacciones"

# Commit 4: Error handling
git commit -m "fix: [Fase 9] Implementar manejo de errores robusto en todos los componentes"

# Commit 5: Logging
git commit -m "feat: [Fase 9] Agregar logs detallados con colores en background y popup"

# Commit 6: Persistencia
git commit -m "test: [Fase 9] Verificar persistencia de wallet entre sesiones"

# Commit 7: Redes
git commit -m "test: [Fase 9] Probar con Hardhat local y Sepolia testnet"

# Commit 8: Bug fixes
git commit -m "fix: [Fase 9] Corregir bugs encontrados durante testing"

# Commit 9: Finalización
git commit -m "feat: [Fase 9] Completado - Extensión completamente funcional y probada"
```

### Criterios de Aceptación:
- ✅ Todos los 11 casos de prueba pasan
- ✅ No hay errores en consola
- ✅ Persistencia funciona correctamente
- ✅ Funciona con Hardhat y Sepolia

### Verificación:
```bash
# Ejecutar todos los tests del documento TAREA_PARA_ESTUDIANTE.md
# Verificar que todo funciona según especificación
```

---

## 📦 ETAPA 10: Documentación Final

**Duración estimada:** 2-3 horas  
**Fecha objetivo:** Día 10

### Tareas:
1. ✅ Crear README.md completo
2. ✅ Agregar comentarios en código
3. ✅ Crear guía de instalación
4. ✅ Documentar troubleshooting
5. ✅ Crear CHANGELOG.md

### Commits Sugeridos:

```bash
# Commit 1: Inicio de fase
git commit -m "docs: [Fase 10] Inicio - Documentación final"

# Commit 2: README
git commit -m "docs: [Fase 10] Crear README.md con instrucciones completas"

# Commit 3: Comentarios código
git commit -m "docs: [Fase 10] Agregar comentarios JSDoc en todos los archivos"

# Commit 4: Guía instalación
git commit -m "docs: [Fase 10] Crear guía de instalación y configuración"

# Commit 5: Troubleshooting
git commit -m "docs: [Fase 10] Documentar problemas comunes y soluciones"

# Commit 6: CHANGELOG
git commit -m "docs: [Fase 10] Crear CHANGELOG.md con historial de cambios"

# Commit 7: Finalización
git commit -m "docs: [Fase 10] Completado - Documentación completa del proyecto"
```

### Criterios de Aceptación:
- ✅ README.md explica el proyecto claramente
- ✅ Código está bien comentado
- ✅ Instrucciones de instalación son claras
- ✅ Troubleshooting cubre problemas comunes

---

## 📊 Resumen del Plan

### Duración Total Estimada
- **Total:** 40-50 horas
- **Semanas:** 2-3 semanas (asumiendo 15-20 horas/semana)

### Distribución por Fase
| Fase | Horas | Días | Prioridad |
|------|-------|------|-----------|
| 1. Setup Inicial | 2-3h | 1 | 🔴 Crítica |
| 2. UI Básica Popup | 4-5h | 1-2 | 🔴 Crítica |
| 3. Provider EIP-1193 | 6-8h | 2-3 | 🔴 Crítica |
| 4. Background Worker | 8-10h | 3-4 | 🔴 Crítica |
| 5. Páginas Independientes | 12-15h | 4-6 | 🔴 Crítica |
| 6. Firma EIP-712 | 3-4h | 6-7 | 🟡 Alta |
| 7. Eventos y Sincronización | 4-5h | 7-8 | 🟡 Alta |
| 8. Features Avanzadas | 6-8h | 8-9 | 🟡 Alta |
| 9. Testing y Debugging | 4-6h | 9-10 | 🟡 Alta |
| 10. Documentación | 2-3h | 10 | 🟢 Media |

### Flujo de Trabajo Recomendado

1. **Crear branch principal:**
   ```bash
   git checkout -b main
   ```

2. **Crear branch para cada fase:**
   ```bash
   git checkout -b fase-1-setup
   # Trabajar en fase 1
   git checkout main
   git merge fase-1-setup
   
   git checkout -b fase-2-ui-basica
   # Trabajar en fase 2
   git checkout main
   git merge fase-2-ui-basica
   # ... y así sucesivamente
   ```

3. **Commits frecuentes:**
   - Hacer commit después de cada tarea completada
   - Usar mensajes descriptivos
   - No hacer commits de trabajo incompleto (usar stash si es necesario)

4. **Tags para entregables:**
   ```bash
   # Al completar cada fase:
   git tag -a v1.0-fase-1 -m "Completada Fase 1: Setup Inicial"
   git tag -a v1.0-fase-2 -m "Completada Fase 2: UI Básica"
   # ... etc
   ```

---

## ✅ Checklist de Entrega

Antes de considerar el proyecto completo, verificar:

- [ ] Todas las 36 especificaciones funcionales implementadas
- [ ] Todos los tests del documento pasan
- [ ] Código compila sin errores
- [ ] No hay errores en consola
- [ ] README.md completo y actualizado
- [ ] Código comentado apropiadamente
- [ ] Commits bien organizados y descriptivos
- [ ] Funciona con Hardhat local
- [ ] Funciona con Sepolia testnet
- [ ] Extension cargable en Chrome sin errores

---

## 🚀 Comenzar Desarrollo

Para comenzar, ejecutar:

```bash
# 1. Verificar que estás en la rama correcta
git status

# 2. Crear branch para Fase 1
git checkout -b fase-1-setup

# 3. Seguir el plan de trabajo de la Fase 1
# ... implementar tareas ...

# 4. Hacer commits según el plan
git add .
git commit -m "feat: [Fase 1] Descripción del cambio"

# 5. Al completar la fase, mergear a main
git checkout main
git merge fase-1-setup
git tag -a v1.0-fase-1 -m "Completada Fase 1"
```

---

**¡Buena suerte con el desarrollo de SafeWallet! 🚀**

