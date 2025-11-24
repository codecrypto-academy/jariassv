#!/bin/bash

# Script de deployment completo para Superfluid EUR Streaming
# Este script:
# 1. Valida/reinicia Anvil
# 2. Despliega el contrato EUR y crea el Super Token EURx (usando DeployAll.s.sol)
# 3. Configura variables de entorno
# 4. Inicia el proyecto web

set -e  # Salir si hay algún error

# Colores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuración
ANVIL_PORT=8545
ANVIL_CHAIN_ID=31337
PRIVATE_KEY="${PRIVATE_KEY:-0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80}"
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SC_DIR="$PROJECT_ROOT/sc"
WEB_DIR="$PROJECT_ROOT/web"
ENV_FILE="$WEB_DIR/.env.local"
ENV_CONFIG_FILE="$PROJECT_ROOT/.env.anvil"

# Funciones de utilidad
log_info() {
    echo -e "${BLUE}[INFO]${NC} $1" >&2
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1" >&2
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1" >&2
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1" >&2
}

# Función para cargar configuración de fork
load_fork_config() {
    # Intentar cargar desde archivo .env.anvil si existe
    if [ -f "$ENV_CONFIG_FILE" ]; then
        source "$ENV_CONFIG_FILE"
        if [ -n "$ANVIL_FORK_URL" ]; then
            log_info "Configuración de fork cargada desde .env.anvil"
            return 0
        fi
    fi

    # Si no está en el archivo, verificar variable de entorno
    if [ -n "$ANVIL_FORK_URL" ]; then
        log_info "Usando ANVIL_FORK_URL de variable de entorno"
        return 0
    fi

    # Si no está configurada, preguntar al usuario
    log_warning "ANVIL_FORK_URL no está configurada"
    echo ""
    log_info "Para usar fork de mainnet, necesitas una API key de un proveedor RPC:"
    echo "  1. Alchemy: https://www.alchemy.com/"
    echo "  2. Infura: https://www.infura.io/"
    echo "  3. QuickNode: https://www.quicknode.com/"
    echo ""
    read -p "¿Deseas configurar el fork ahora? (s/n): " -n 1 -r
    echo ""
    
    if [[ $REPLY =~ ^[Ss]$ ]]; then
        echo ""
        log_info "Opciones:"
        echo "  1. Alchemy (recomendado)"
        echo "  2. Infura"
        echo "  3. Otra URL personalizada"
        echo "  4. Saltar (usar Anvil sin fork)"
        read -p "Selecciona una opción (1-4): " -n 1 -r
        echo ""
        
        case $REPLY in
            1)
                read -p "Ingresa tu Alchemy API Key: " ALCHEMY_KEY
                if [ -n "$ALCHEMY_KEY" ]; then
                    ANVIL_FORK_URL="https://eth-mainnet.g.alchemy.com/v2/$ALCHEMY_KEY"
                fi
                ;;
            2)
                read -p "Ingresa tu Infura Project ID: " INFURA_ID
                if [ -n "$INFURA_ID" ]; then
                    ANVIL_FORK_URL="https://mainnet.infura.io/v3/$INFURA_ID"
                fi
                ;;
            3)
                read -p "Ingresa la URL completa del RPC: " CUSTOM_URL
                if [ -n "$CUSTOM_URL" ]; then
                    ANVIL_FORK_URL="$CUSTOM_URL"
                fi
                ;;
            4)
                log_info "Saltando configuración de fork. Se usará Anvil sin fork."
                ANVIL_FORK_URL=""
                ;;
        esac
        
        # Guardar en archivo .env.anvil
        if [ -n "$ANVIL_FORK_URL" ]; then
            printf "ANVIL_FORK_URL=%s\n" "$ANVIL_FORK_URL" > "$ENV_CONFIG_FILE"
            log_success "Configuración guardada en $ENV_CONFIG_FILE"
        fi
    fi
}

# Función para verificar si Anvil está corriendo
check_anvil() {
    if lsof -Pi :$ANVIL_PORT -sTCP:LISTEN -t >/dev/null 2>&1; then
        return 0
    else
        return 1
    fi
}

# Función para iniciar Anvil
start_anvil() {
    log_info "Iniciando Anvil..."
    
    # Cargar configuración de fork
    load_fork_config
    
    # Construir comando de Anvil
    ANVIL_CMD="anvil --chain-id $ANVIL_CHAIN_ID --port $ANVIL_PORT"
    
    if [ -n "$ANVIL_FORK_URL" ]; then
        log_info "Iniciando Anvil con fork de mainnet..."
        log_info "Fork URL: ${ANVIL_FORK_URL%%/*}...${ANVIL_FORK_URL##*/}"
        ANVIL_CMD="$ANVIL_CMD --fork-url $ANVIL_FORK_URL"
    else
        log_warning "Iniciando Anvil sin fork (modo local)"
        log_warning "Los contratos de Superfluid no estarán disponibles"
    fi
    
    # Iniciar Anvil en background
    $ANVIL_CMD > /dev/null 2>&1 &
    ANVIL_PID=$!
    
    # Esperar a que Anvil esté listo
    log_info "Esperando a que Anvil esté listo..."
    for i in {1..30}; do
        if curl -s -X POST -H "Content-Type: application/json" \
            --data '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' \
            http://127.0.0.1:$ANVIL_PORT > /dev/null 2>&1; then
            log_success "Anvil está corriendo (PID: $ANVIL_PID)"
            return 0
        fi
        sleep 1
    done
    
    log_error "Anvil no respondió después de 30 segundos"
    return 1
}

# Función para desplegar ambos contratos (EUR y EURx) usando DeployAll.s.sol
deploy_all_contracts() {
    # TODOS los logs deben ir a stderr (>&2) para que no se capturen cuando se captura el output
    log_info "Desplegando contratos EUR y EURx..." >&2
    
    cd "$SC_DIR"
    
    # Verificar que Foundry esté instalado
    if ! command -v forge &> /dev/null; then
        log_error "Foundry no está instalado. Por favor instálalo primero." >&2
        exit 1
    fi
    
    # Verificar que el fork esté activo antes de intentar crear EURx
    load_fork_config >&2
    if [ -z "$ANVIL_FORK_URL" ]; then
        log_warning "Fork de mainnet no está configurado. No se puede crear EURx automáticamente." >&2
        log_info "Configura el fork ejecutando el script nuevamente y seleccionando la opción de fork." >&2
        log_info "O crea EURx manualmente desde el frontend después del deployment." >&2
    fi
    
    # Exportar PRIVATE_KEY para el script
    export PRIVATE_KEY
    
    # Desplegar ambos contratos
    log_info "Ejecutando script DeployAll.s.sol (despliega EUR y crea EURx)..." >&2
    
    # Guardar output en archivo temporal para mejor parsing
    TEMP_OUTPUT=$(mktemp)
    
    # Ejecutar deployment y guardar output (redirigir stderr también)
    log_info "Ejecutando: forge script script/DeployAll.s.sol:DeployAllScript --rpc-url http://127.0.0.1:$ANVIL_PORT --broadcast" >&2
    
    if ! forge script script/DeployAll.s.sol:DeployAllScript \
        --rpc-url http://127.0.0.1:$ANVIL_PORT \
        --private-key $PRIVATE_KEY \
        --broadcast \
        -vvv > "$TEMP_OUTPUT" 2>&1; then
        log_error "El deployment falló. Revisando output..." >&2
        cat "$TEMP_OUTPUT" >&2
        rm -f "$TEMP_OUTPUT"
        exit 1
    fi
    
    # Mostrar output relevante (sin todo el verbose) - redirigir a stderr para que no se mezcle
    log_info "Resultado del deployment:" >&2
    grep -E "(Euro token deployed|EURx|Deployer|Total supply|deployed at|created at|address|Summary)" "$TEMP_OUTPUT" 2>/dev/null | while IFS= read -r line; do
        printf "   %s\n" "$line" >&2
    done || true
    
    # Debug: mostrar líneas que contienen direcciones
    log_info "Líneas con direcciones en el output:" >&2
    grep -iE "(0x[a-fA-F0-9]{40})" "$TEMP_OUTPUT" 2>/dev/null | grep -E "(EUR|Euro|EURx|address|deployed|created)" | head -10 | while IFS= read -r line; do
        printf "   %s\n" "$line" >&2
    done || true
    
    # Extraer las direcciones de los contratos
    # Primero buscar en el output del script (más confiable para distinguir EUR de EURx)
    local eur_address=""
    local eurx_address=""
    
    log_info "Buscando direcciones en output del script..." >&2
    # Buscar la línea que dice "Euro token deployed at:" o "Euro (EUR) address:"
    eur_address=$(grep -iE "(Euro token deployed at|Euro \(EUR\) address:)" "$TEMP_OUTPUT" 2>/dev/null | grep -oE '0x[a-fA-F0-9]{40}' | head -n 1 || echo "")
    
    # Si no se encuentra, buscar cualquier línea con "Euro" y una dirección
    if [ -z "$eur_address" ]; then
        eur_address=$(grep -i "Euro" "$TEMP_OUTPUT" 2>/dev/null | grep -oE '0x[a-fA-F0-9]{40}' | head -n 1 || echo "")
    fi
    
    # Buscar la línea que dice "EURx Super Token created at:" o "EURx address:"
    eurx_address=$(grep -iE "(EURx.*created at|EURx address:)" "$TEMP_OUTPUT" 2>/dev/null | grep -oE '0x[a-fA-F0-9]{40}' | head -n 1 || echo "")
    
    # Si no se encuentra, buscar cualquier línea con "EURx" y una dirección
    if [ -z "$eurx_address" ]; then
        eurx_address=$(grep -i "EURx" "$TEMP_OUTPUT" 2>/dev/null | grep -oE '0x[a-fA-F0-9]{40}' | head -n 1 || echo "")
    fi
    
    # Si no se encuentra en el output, buscar en el broadcast folder
    if [ -z "$eur_address" ] || [ -z "$eurx_address" ]; then
        BROADCAST_FILE=$(find "$SC_DIR/broadcast" -name "run-latest.json" 2>/dev/null | head -n 1)
        if [ -n "$BROADCAST_FILE" ]; then
            log_info "Buscando direcciones en broadcast file: $BROADCAST_FILE" >&2
            # Buscar todas las direcciones de contratos desplegados
            local all_addresses=($(grep -oE '"contractAddress"[[:space:]]*:[[:space:]]*"0x[a-fA-F0-9]{40}"' "$BROADCAST_FILE" 2>/dev/null | grep -oE '0x[a-fA-F0-9]{40}' || echo ""))
            
            # Si no tenemos EUR, tomar la primera dirección
            if [ -z "$eur_address" ] && [ ${#all_addresses[@]} -ge 1 ]; then
                eur_address="${all_addresses[0]}"
                log_info "EUR encontrado en broadcast: $eur_address" >&2
            fi
            
            # Si no tenemos EURx, buscar una dirección diferente a EUR
            if [ -z "$eurx_address" ] && [ ${#all_addresses[@]} -ge 2 ]; then
                # Buscar la primera dirección que sea diferente a EUR
                for addr in "${all_addresses[@]}"; do
                    if [ "$addr" != "$eur_address" ] && [ -n "$addr" ]; then
                        eurx_address="$addr"
                        log_info "EURx encontrado en broadcast: $eurx_address" >&2
                        break
                    fi
                done
            fi
        fi
    fi
    
    # Verificar que EURx sea diferente de EUR
    if [ -n "$eurx_address" ] && [ "$eurx_address" = "$eur_address" ]; then
        log_warning "EURx tiene la misma dirección que EUR, esto es incorrecto. Limpiando EURx." >&2
        eurx_address=""
    fi
    
    # Log de las direcciones encontradas
    log_info "Direcciones extraídas:" >&2
    log_info "  EUR: ${eur_address:-'(no encontrado)'}" >&2
    log_info "  EURx: ${eurx_address:-'(no encontrado)'}" >&2
    
    # Limpiar archivo temporal
    rm -f "$TEMP_OUTPUT"
    
    if [ -z "$eur_address" ]; then
        log_error "No se pudo extraer la dirección del contrato EUR" >&2
        log_error "Revisa el output del deployment arriba" >&2
        log_error "Verifica que el script DeployAll.s.sol se ejecutó correctamente" >&2
        exit 1
    fi
    
    # Verificar que el contrato EUR realmente existe antes de continuar
    log_info "Verificando que el contrato EUR existe en $eur_address..." >&2
    sleep 2  # Esperar a que se confirme
    
    local max_attempts=10
    local attempt=0
    local contract_verified=false
    
    while [ $attempt -lt $max_attempts ]; do
        CONTRACT_CODE=$(cast code "$eur_address" --rpc-url "http://127.0.0.1:$ANVIL_PORT" 2>/dev/null || echo "")
        if [ -n "$CONTRACT_CODE" ] && [ "$CONTRACT_CODE" != "0x" ] && [ "$CONTRACT_CODE" != "0x0" ]; then
            contract_verified=true
            break
        fi
        attempt=$((attempt + 1))
        sleep 1
    done
    
    if [ "$contract_verified" = false ]; then
        log_error "El contrato EUR no se confirmó después de $max_attempts intentos" >&2
        log_error "Dirección esperada: $eur_address" >&2
        log_error "Verifica que Anvil esté corriendo y que el deployment se completó" >&2
        exit 1
    fi
    
    log_success "Contrato EUR desplegado y verificado en: $eur_address" >&2
    
    # Verificar EURx si se creó
    if [ -n "$eurx_address" ]; then
        log_info "Verificando que el contrato EURx existe en $eurx_address..." >&2
        sleep 2
        
        attempt=0
        contract_verified=false
        
        while [ $attempt -lt $max_attempts ]; do
            CONTRACT_CODE=$(cast code "$eurx_address" --rpc-url "http://127.0.0.1:$ANVIL_PORT" 2>/dev/null || echo "")
            if [ -n "$CONTRACT_CODE" ] && [ "$CONTRACT_CODE" != "0x" ] && [ "$CONTRACT_CODE" != "0x0" ]; then
                contract_verified=true
                break
            fi
            attempt=$((attempt + 1))
            sleep 1
        done
        
        if [ "$contract_verified" = true ]; then
            log_success "Contrato EURx creado y verificado en: $eurx_address" >&2
        else
            log_warning "EURx no se pudo verificar, pero puede existir. Revisa manualmente." >&2
            eurx_address=""  # Limpiar si no se puede verificar
        fi
    else
        log_warning "EURx no se creó automáticamente. Puede ser porque:" >&2
        log_warning "  1. El fork de mainnet no está activo" >&2
        log_warning "  2. Hubo un error en la creación" >&2
        log_warning "  3. Puedes crearlo desde el frontend después" >&2
    fi
    
    # Imprimir ambas direcciones en formato: EUR_ADDRESS|EURX_ADDRESS
    # Esto permite parsear fácilmente en la función main
    printf "%s|%s\n" "$eur_address" "${eurx_address:-}"
}

# Función para actualizar archivo .env.local
update_env_file() {
    local eur_address=$1
    local eurx_address=$2
    
    log_info "Actualizando archivo .env.local..." >&2
    log_info "  Parámetros recibidos: eur_address=$eur_address, eurx_address=${eurx_address:-'(vacío)'}" >&2
    
    # Crear archivo temporal
    temp_file=$(mktemp)
    
    # Verificar que el archivo temporal se creó
    if [ ! -f "$temp_file" ]; then
        log_error "No se pudo crear archivo temporal" >&2
        return 1
    fi
    
    # Usar printf para mayor control y evitar problemas con echo
    printf "# Superfluid EUR Streaming - Environment Variables\n" > "$temp_file"
    printf "# Generated by deploy.sh - %s\n\n" "$(date '+%Y-%m-%d %H:%M:%S')" >> "$temp_file"
    
    # Verificar que eur_address no esté vacío
    if [ -z "$eur_address" ]; then
        log_error "eur_address está vacío, no se puede actualizar .env.local" >&2
        rm -f "$temp_file"
        return 1
    fi
    
    printf "NEXT_PUBLIC_EUR_ADDRESS=%s\n" "$eur_address" >> "$temp_file"
    
    # Limpiar la dirección de EURx de cualquier código ANSI o espacios antes de escribir
    local clean_eurx_address=""
    if [ -n "$eurx_address" ]; then
        clean_eurx_address=$(echo "$eurx_address" | sed 's/\x1b\[[0-9;]*m//g' | tr -d '[:space:]' | grep -oE '^0x[a-fA-F0-9]{40}$' || echo "")
    fi
    
    # Escribir EURx si está disponible y es diferente de EUR
    if [ -n "$clean_eurx_address" ]; then
        if [ "$clean_eurx_address" = "$eur_address" ]; then
            log_warning "EURx tiene la misma dirección que EUR, esto no debería pasar. No se guardará EURx." >&2
            printf "NEXT_PUBLIC_EURX_ADDRESS=\n" >> "$temp_file"
        else
            printf "NEXT_PUBLIC_EURX_ADDRESS=%s\n" "$clean_eurx_address" >> "$temp_file"
            log_info "EURx guardado: $clean_eurx_address" >&2
        fi
    else
        log_info "EURx no disponible, dejando vacío" >&2
        printf "NEXT_PUBLIC_EURX_ADDRESS=\n" >> "$temp_file"
    fi
    
    printf "NEXT_PUBLIC_RPC_URL=http://127.0.0.1:%s\n" "$ANVIL_PORT" >> "$temp_file"
    
    # Agregar clave privada de Anvil (cuenta 0 por defecto)
    # Solo para desarrollo local - NUNCA usar en producción
    printf "\n# Clave privada de Anvil (solo para desarrollo local)\n" >> "$temp_file"
    printf "# ⚠️  ADVERTENCIA: Esta clave es solo para desarrollo. NUNCA usar en producción.\n" >> "$temp_file"
    printf "NEXT_PUBLIC_ANVIL_PRIVATE_KEY=%s\n" "$PRIVATE_KEY" >> "$temp_file"
    
    # Si el archivo .env.local ya existe, preservar otras variables que no estamos actualizando
    if [ -f "$ENV_FILE" ]; then
        # Extraer variables que no estamos actualizando y agregarlas al final
        # Filtrar solo líneas que empiezan con letras mayúsculas (variables de entorno)
        while IFS= read -r line; do
            # Ignorar líneas vacías, comentarios, y nuestras variables
            if [[ -n "$line" ]] && \
               [[ ! "$line" =~ ^[[:space:]]*# ]] && \
               [[ ! "$line" =~ ^NEXT_PUBLIC_EUR_ADDRESS= ]] && \
               [[ ! "$line" =~ ^NEXT_PUBLIC_EURX_ADDRESS= ]] && \
               [[ ! "$line" =~ ^NEXT_PUBLIC_RPC_URL= ]] && \
               [[ ! "$line" =~ ^NEXT_PUBLIC_ANVIL_PRIVATE_KEY= ]]; then
                printf "%s\n" "$line" >> "$temp_file"
            fi
        done < "$ENV_FILE"
    fi
    
    # Crear directorio si no existe
    mkdir -p "$(dirname "$ENV_FILE")"
    
    # Mover archivo temporal al destino
    if ! mv "$temp_file" "$ENV_FILE"; then
        log_error "No se pudo mover archivo temporal a $ENV_FILE" >&2
        rm -f "$temp_file"
        return 1
    fi
    
    log_success "Archivo .env.local actualizado en: $ENV_FILE" >&2
    
    # Verificar que el archivo se creó correctamente
    if [ -f "$ENV_FILE" ]; then
        log_info "Verificación del archivo .env.local:" >&2
        local saved_eur=$(grep '^NEXT_PUBLIC_EUR_ADDRESS=' "$ENV_FILE" 2>/dev/null | cut -d'=' -f2 || echo "(no encontrado)")
        local saved_eurx=$(grep '^NEXT_PUBLIC_EURX_ADDRESS=' "$ENV_FILE" 2>/dev/null | cut -d'=' -f2 || echo "(no encontrado)")
        log_info "  NEXT_PUBLIC_EUR_ADDRESS=$saved_eur" >&2
        log_info "  NEXT_PUBLIC_EURX_ADDRESS=$saved_eurx" >&2
    else
        log_error "El archivo .env.local no se creó correctamente en: $ENV_FILE" >&2
        return 1
    fi
}

# Función para instalar dependencias
install_dependencies() {
    log_info "Verificando dependencias..." >&2
    
    # Verificar dependencias de smart contracts
    if [ ! -d "$SC_DIR/lib" ] || [ -z "$(ls -A $SC_DIR/lib 2>/dev/null)" ]; then
        log_info "Instalando dependencias de smart contracts..." >&2
        cd "$SC_DIR"
        forge install >&2 || log_warning "Error instalando dependencias de Foundry" >&2
    fi
    
    # Verificar dependencias de web
    if [ ! -d "$WEB_DIR/node_modules" ]; then
        log_info "Instalando dependencias de web..." >&2
        cd "$WEB_DIR"
        npm install >&2 || log_warning "Error instalando dependencias de npm" >&2
    fi
}

# Función para iniciar el servidor web
start_web() {
    log_info "Iniciando servidor web..." >&2
    cd "$WEB_DIR"
    npm run dev
}

# Función principal
main() {
    log_info "=== Superfluid EUR Streaming - Deployment Script ==="
    echo ""
    
    # 1. Verificar/Iniciar Anvil
    if ! check_anvil; then
        start_anvil || exit 1
    fi
    
    # Esperar un poco más para asegurar que Anvil esté completamente listo
    sleep 3
    
    # 2. Desplegar ambos contratos (EUR y EURx) usando DeployAll.s.sol
    log_info "Desplegando contratos EUR y EURx..." >&2
    DEPLOYMENT_RESULT=$(deploy_all_contracts)
    if [ -z "$DEPLOYMENT_RESULT" ]; then
        log_error "Fallo en el deployment de los contratos"
        exit 1
    fi
    
    # Parsear el resultado (formato: EUR_ADDRESS|EURX_ADDRESS)
    EUR_ADDRESS=$(echo "$DEPLOYMENT_RESULT" | cut -d'|' -f1)
    EURX_ADDRESS=$(echo "$DEPLOYMENT_RESULT" | cut -d'|' -f2)
    
    # Debug: mostrar las direcciones obtenidas
    log_info "Direcciones obtenidas del deployment:" >&2
    log_info "  EUR_ADDRESS: ${EUR_ADDRESS:-'(vacío)'}" >&2
    log_info "  EURX_ADDRESS: ${EURX_ADDRESS:-'(vacío)'}" >&2
    
    if [ -z "$EUR_ADDRESS" ]; then
        log_error "No se pudo obtener la dirección del contrato EUR"
        exit 1
    fi
    
    # 3. Actualizar variables de entorno
    log_info "Llamando update_env_file con EUR=$EUR_ADDRESS y EURX=${EURX_ADDRESS:-'(vacío)'}" >&2
    update_env_file "$EUR_ADDRESS" "$EURX_ADDRESS"
    
    # 4. Instalar dependencias
    install_dependencies
    
    # 5. Mostrar resumen
    echo ""
    log_success "=== Deployment Completado ==="
    echo ""
    log_info "📋 Resumen:"
    echo "   • Contrato EUR: $EUR_ADDRESS"
    if [ -n "$EURX_ADDRESS" ]; then
        echo "   • Contrato EURx: $EURX_ADDRESS"
    else
        echo "   • Contrato EURx: No creado"
        echo ""
        log_warning "⚠️  IMPORTANTE: Debes crear el EURx desde el frontend:" >&2
        echo "   1. Inicia el servidor: cd web && npm run dev" >&2
        echo "   2. Ve a http://localhost:3000/create-eurx" >&2
        echo "   3. Haz clic en 'Crear EURx Super Token'" >&2
        echo "   4. Copia la dirección generada y actualiza .env.local" >&2
        echo ""
    fi
    echo "   • Anvil: http://127.0.0.1:$ANVIL_PORT"
    if [ -n "$ANVIL_FORK_URL" ]; then
        echo "   • Fork de mainnet: ✅ Activado"
    else
        echo "   • Fork de mainnet: ❌ Desactivado (modo local)"
        log_warning "Sin fork, los contratos de Superfluid no estarán disponibles" >&2
    fi
    echo "   • Variables de entorno: $ENV_FILE"
    echo ""
    
    # 6. Iniciar web si se solicita
    if [[ "$1" == "--start-web" ]] || [[ "$1" == "-w" ]]; then
        echo ""
        start_web
    else
        log_info "Para iniciar el servidor web, ejecuta:"
        log_info "  cd web && npm run dev"
        echo ""
        log_info "O ejecuta este script con el flag --start-web o -w:"
        log_info "  ./scripts/deploy.sh --start-web"
    fi
}

# Ejecutar función principal
main "$@"

