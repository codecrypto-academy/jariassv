#!/bin/bash

# Script de deployment completo para Superfluid EUR Streaming
# Este script:
# 1. Valida/reinicia Anvil
# 2. Despliega el contrato EUR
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
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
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
                log_info "Continuando sin fork de mainnet"
                ANVIL_FORK_URL=""
                ;;
            *)
                log_warning "Opción inválida, continuando sin fork"
                ANVIL_FORK_URL=""
                ;;
        esac

        # Guardar configuración en archivo .env.anvil
        if [ -n "$ANVIL_FORK_URL" ]; then
            printf "ANVIL_FORK_URL=%s\n" "$ANVIL_FORK_URL" > "$ENV_CONFIG_FILE"
            log_success "Configuración guardada en .env.anvil"
        else
            printf "# ANVIL_FORK_URL=\n# Para usar fork de mainnet, descomenta y configura la URL\n" > "$ENV_CONFIG_FILE"
        fi
    else
        log_info "Continuando sin fork de mainnet (modo local)"
        ANVIL_FORK_URL=""
    fi
}

# Función para verificar si Anvil está corriendo
check_anvil() {
    if lsof -Pi :$ANVIL_PORT -sTCP:LISTEN -t >/dev/null 2>&1 ; then
        log_info "Anvil está corriendo en el puerto $ANVIL_PORT"
        return 0
    else
        log_warning "Anvil no está corriendo en el puerto $ANVIL_PORT"
        return 1
    fi
}

# Función para iniciar Anvil
start_anvil() {
    log_info "Iniciando Anvil..."
    
    # Cargar configuración de fork
    load_fork_config
    
    # Matar cualquier proceso de Anvil existente
    pkill -f "anvil.*$ANVIL_PORT" 2>/dev/null || true
    sleep 2
    
    # Iniciar Anvil en background
    if [ -n "$ANVIL_FORK_URL" ]; then
        log_info "Iniciando Anvil con fork de mainnet..."
        log_info "Fork URL: ${ANVIL_FORK_URL%%/*}...${ANVIL_FORK_URL##*/}" # Mostrar solo inicio y fin por seguridad
        anvil --chain-id $ANVIL_CHAIN_ID --fork-url "$ANVIL_FORK_URL" > /tmp/anvil.log 2>&1 &
    else
        log_warning "Iniciando Anvil sin fork (modo local)"
        log_warning "Los contratos de Superfluid no estarán disponibles en modo local"
        anvil --chain-id $ANVIL_CHAIN_ID > /tmp/anvil.log 2>&1 &
    fi
    
    ANVIL_PID=$!
    log_info "Anvil iniciado con PID: $ANVIL_PID"
    
    # Esperar a que Anvil esté listo
    log_info "Esperando a que Anvil esté listo..."
    for i in {1..30}; do
        if check_anvil; then
            log_success "Anvil está listo"
            # Verificar que Anvil realmente responda
            if curl -s -X POST -H "Content-Type: application/json" \
                --data '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' \
                http://127.0.0.1:$ANVIL_PORT >/dev/null 2>&1; then
                log_success "Anvil responde correctamente"
                return 0
            else
                log_warning "Anvil está corriendo pero no responde, intentando de nuevo..."
            fi
        fi
        sleep 1
        if [ $((i % 5)) -eq 0 ]; then
            log_info "Esperando... ($i/30)"
        fi
    done
    
    log_error "Anvil no respondió después de 30 segundos"
    log_error "Revisa los logs en /tmp/anvil.log para más detalles"
    return 1
}

# Función para desplegar el contrato
deploy_contract() {
    # TODOS los logs deben ir a stderr (>&2) para que no se capturen cuando se hace EUR_ADDRESS=$(deploy_contract)
    log_info "Desplegando contrato EUR..." >&2
    
    cd "$SC_DIR"
    
    # Verificar que Foundry esté instalado
    if ! command -v forge &> /dev/null; then
        log_error "Foundry no está instalado. Por favor instálalo primero." >&2
        exit 1
    fi
    
    # Exportar PRIVATE_KEY para el script
    export PRIVATE_KEY
    
    # Desplegar el contrato
    log_info "Ejecutando script de deployment..." >&2
    
    # Guardar output en archivo temporal para mejor parsing
    TEMP_OUTPUT=$(mktemp)
    
    # Ejecutar deployment y guardar output (redirigir stderr también)
    log_info "Ejecutando: forge script script/DeployEuro.s.sol:DeployEuroScript --rpc-url http://127.0.0.1:$ANVIL_PORT --broadcast" >&2
    
    if ! forge script script/DeployEuro.s.sol:DeployEuroScript \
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
    grep -E "(Euro token deployed|Deployer|Total supply|deployed at)" "$TEMP_OUTPUT" 2>/dev/null | while IFS= read -r line; do
        printf "   %s\n" "$line" >&2
    done || true
    
    # Extraer la dirección del contrato del output
    # Primero buscar en el broadcast folder (más confiable)
    BROADCAST_FILE=$(find "$SC_DIR/broadcast" -name "run-latest.json" 2>/dev/null | head -n 1)
    if [ -n "$BROADCAST_FILE" ]; then
        log_info "Buscando dirección en broadcast file: $BROADCAST_FILE" >&2
        # Buscar todas las direcciones de contratos desplegados
        EUR_ADDRESS=$(grep -oE '"contractAddress"[[:space:]]*:[[:space:]]*"0x[a-fA-F0-9]{40}"' "$BROADCAST_FILE" 2>/dev/null | grep -oE '0x[a-fA-F0-9]{40}' | head -n 1 || echo "")
        
        # Si hay múltiples contratos, buscar el que corresponde a Euro
        if [ -z "$EUR_ADDRESS" ]; then
            # Buscar por el nombre del contrato en el JSON
            EUR_ADDRESS=$(grep -A 5 -B 5 "DeployEuroScript" "$BROADCAST_FILE" 2>/dev/null | grep -oE '"contractAddress"[[:space:]]*:[[:space:]]*"0x[a-fA-F0-9]{40}"' | grep -oE '0x[a-fA-F0-9]{40}' | head -n 1 || echo "")
        fi
    fi
    
    # Si no se encuentra en el broadcast file, buscar en el output
    if [ -z "$EUR_ADDRESS" ]; then
        log_info "Buscando dirección en output del script..." >&2
        # Buscar la línea que dice "Euro token deployed at:"
        EUR_ADDRESS=$(grep -i "Euro token deployed at:" "$TEMP_OUTPUT" 2>/dev/null | grep -oE '0x[a-fA-F0-9]{40}' | head -n 1 || echo "")
        
        # Si aún no se encuentra, buscar cualquier dirección después de "deployed"
        if [ -z "$EUR_ADDRESS" ]; then
            EUR_ADDRESS=$(grep -i "deployed" "$TEMP_OUTPUT" 2>/dev/null | grep -oE '0x[a-fA-F0-9]{40}' | tail -n 1 || echo "")
        fi
    fi
    
    # Limpiar archivo temporal
    rm -f "$TEMP_OUTPUT"
    
    if [ -z "$EUR_ADDRESS" ]; then
        log_error "No se pudo extraer la dirección del contrato EUR" >&2
        log_error "Revisa el output del deployment arriba" >&2
        log_error "Verifica que el script DeployEuro.s.sol se ejecutó correctamente" >&2
        exit 1
    fi
    
    # Verificar que el contrato realmente existe antes de continuar
    log_info "Verificando que el contrato existe en $EUR_ADDRESS..." >&2
    sleep 2  # Esperar a que se confirme
    
    local max_attempts=10
    local attempt=0
    local contract_verified=false
    
    while [ $attempt -lt $max_attempts ]; do
        CONTRACT_CODE=$(cast code "$EUR_ADDRESS" --rpc-url "http://127.0.0.1:$ANVIL_PORT" 2>/dev/null || echo "")
        if [ -n "$CONTRACT_CODE" ] && [ "$CONTRACT_CODE" != "0x" ] && [ "$CONTRACT_CODE" != "0x0" ]; then
            contract_verified=true
            break
        fi
        attempt=$((attempt + 1))
        sleep 1
    done
    
    if [ "$contract_verified" = false ]; then
        log_error "El contrato EUR no se confirmó después de $max_attempts intentos" >&2
        log_error "Dirección esperada: $EUR_ADDRESS" >&2
        log_error "Verifica que Anvil esté corriendo y que el deployment se completó" >&2
        exit 1
    fi
    
    log_success "Contrato EUR desplegado y verificado en: $EUR_ADDRESS" >&2
    # SOLO imprimir la dirección a stdout (sin ningún log)
    printf "%s\n" "$EUR_ADDRESS"
}

# Función para crear el Super Token EURx
create_eurx() {
    local eur_address=$1
    
    # IMPORTANTE: Todos los logs deben ir a stderr (>&2) para que no se capturen cuando se hace EURX_ADDRESS=$(create_eurx)
    # Verificar que el fork esté activo antes de intentar crear EURx
    # Redirigir stderr temporalmente para evitar que load_fork_config contamine stdout
    load_fork_config >&2
    if [ -z "$ANVIL_FORK_URL" ]; then
        log_warning "Fork de mainnet no está configurado. No se puede crear EURx automáticamente." >&2
        log_info "Configura el fork ejecutando el script nuevamente y seleccionando la opción de fork." >&2
        # Imprimir cadena vacía a stdout (sin logs)
        printf ""
        return
    fi
    
    log_info "Intentando crear Super Token EURx..." >&2
    log_warning "Nota: La creación automática de EURx puede fallar. Si falla, créalo desde el frontend." >&2
    
    # Intentar usar cast directamente
    if command -v cast &> /dev/null; then
        log_info "Intentando crear EURx usando cast..." >&2
        
        TEMP_OUTPUT=$(mktemp)
        SUPER_TOKEN_FACTORY="0x0422689cc4087b6B7280e0a7e7F655200ec86Ae1"
        
        # Primero, aprobar el token EUR al factory
        log_info "Aprobando EUR al SuperTokenFactory..." >&2
        cast send "$eur_address" \
            "approve(address,uint256)" \
            "$SUPER_TOKEN_FACTORY" \
            "$(cast --to-wei 1000000 ether)" \
            --rpc-url "http://127.0.0.1:$ANVIL_PORT" \
            --private-key "$PRIVATE_KEY" > "$TEMP_OUTPUT" 2>&1 || {
            log_warning "No se pudo aprobar EUR al factory" >&2
        }
        
        # Verificar que el contrato EUR existe y tiene código
        # Esperar un poco para asegurar que el contrato esté confirmado
        log_info "Verificando contrato EUR..." >&2
        sleep 2
        
        # Intentar verificar el código del contrato con varios intentos
        local max_attempts=5
        local attempt=0
        EUR_CODE=""
        
        while [ $attempt -lt $max_attempts ]; do
            EUR_CODE=$(cast code "$eur_address" --rpc-url "http://127.0.0.1:$ANVIL_PORT" 2>/dev/null || echo "")
            if [ -n "$EUR_CODE" ] && [ "$EUR_CODE" != "0x" ] && [ "$EUR_CODE" != "0x0" ]; then
                log_success "Contrato EUR verificado en $eur_address" >&2
                break
            fi
            attempt=$((attempt + 1))
            if [ $attempt -lt $max_attempts ]; then
                log_info "Esperando confirmación del contrato... (intento $attempt/$max_attempts)" >&2
                sleep 1
            fi
        done
        
        if [ -z "$EUR_CODE" ] || [ "$EUR_CODE" = "0x" ] || [ "$EUR_CODE" = "0x0" ]; then
            log_error "El contrato EUR no existe o no tiene código en $eur_address" >&2
            log_error "Esto puede deberse a que el contrato aún no se ha confirmado." >&2
            log_info "El EURx debe crearse desde el frontend después de que el contrato esté confirmado." >&2
            rm -f "$TEMP_OUTPUT"
            # Imprimir cadena vacía a stdout (sin logs)
            printf ""
            return
        fi
        
        # Verificar que la aprobación se hizo correctamente
        log_info "Verificando aprobación de EUR al factory..." >&2
        ALLOWANCE=$(cast call "$eur_address" \
            "allowance(address,address)(uint256)" \
            "$(cast wallet address --private-key "$PRIVATE_KEY")" \
            "$SUPER_TOKEN_FACTORY" \
            --rpc-url "http://127.0.0.1:$ANVIL_PORT" 2>/dev/null | grep -oE '[0-9]+' | head -n 1 || echo "0")
        
        if [ "$ALLOWANCE" = "0" ] || [ -z "$ALLOWANCE" ]; then
            log_warning "La aprobación puede no haberse completado correctamente" >&2
            log_info "Reintentando aprobación..." >&2
            cast send "$eur_address" \
                "approve(address,uint256)" \
                "$SUPER_TOKEN_FACTORY" \
                "$(cast --to-wei 1000000 ether)" \
                --rpc-url "http://127.0.0.1:$ANVIL_PORT" \
                --private-key "$PRIVATE_KEY" >/dev/null 2>&1 || true
            sleep 1
        fi
        
        # Intentar crear el wrapper con la firma correcta
        # La firma correcta según la documentación de Superfluid es:
        # createERC20Wrapper(IERC20 underlyingToken, uint8 underlyingDecimals, string calldata name, string calldata symbol, uint8 upgradability)
        log_info "Llamando a createERC20Wrapper..." >&2
        log_info "Parámetros: token=$eur_address, decimals=18, name='Super Euro', symbol='EURx', upgradability=1" >&2
        
        # Intentar primero con upgradability
        if ! timeout 10 cast send "$SUPER_TOKEN_FACTORY" \
            "createERC20Wrapper(address,uint8,string,string,uint8)" \
            "$eur_address" \
            18 \
            "Super Euro" \
            "EURx" \
            1 \
            --rpc-url "http://127.0.0.1:$ANVIL_PORT" \
            --private-key "$PRIVATE_KEY" > "$TEMP_OUTPUT" 2>&1; then
            
            log_warning "Error al crear EURx con upgradability. Intentando sin upgradability..." >&2
            cat "$TEMP_OUTPUT" >&2 || true
            
            # Intentar sin upgradability
            if ! timeout 10 cast send "$SUPER_TOKEN_FACTORY" \
                "createERC20Wrapper(address,uint8,string,string)" \
                "$eur_address" \
                18 \
                "Super Euro" \
                "EURx" \
                --rpc-url "http://127.0.0.1:$ANVIL_PORT" \
                --private-key "$PRIVATE_KEY" > "$TEMP_OUTPUT" 2>&1; then
                
                log_error "Error al crear EURx. Detalles:" >&2
                cat "$TEMP_OUTPUT" >&2 || true
                
                log_info "" >&2
                log_info "El EURx debe crearse desde el frontend usando el SDK de Superfluid." >&2
                log_info "Esto es más confiable porque el SDK maneja mejor los detalles del contrato." >&2
                log_info "Pasos:" >&2
                log_info "  1. Inicia el servidor: cd web && npm run dev" >&2
                log_info "  2. Ve a http://localhost:3000/create-eurx" >&2
                log_info "  3. Haz clic en 'Crear EURx Super Token'" >&2
                log_info "  4. Copia la dirección generada y actualiza .env.local" >&2
                rm -f "$TEMP_OUTPUT"
                # Imprimir cadena vacía a stdout (sin logs)
                printf ""
                return
            fi
        fi
        
        # Obtener el hash de la transacción
        TX_HASH=$(grep -oE '0x[a-fA-F0-9]{64}' "$TEMP_OUTPUT" 2>/dev/null | head -n 1 || echo "")
        rm -f "$TEMP_OUTPUT"
        
        if [ -z "$TX_HASH" ]; then
            log_warning "No se pudo obtener el hash de la transacción." >&2
            log_info "Por favor, crea el EURx desde el frontend:" >&2
            log_info "  1. Inicia el servidor web: cd web && npm run dev" >&2
            log_info "  2. Ve a la página 'Create EURx' en el sidebar" >&2
            log_info "  3. Haz clic en 'Crear EURx Super Token'" >&2
            # Imprimir cadena vacía a stdout (sin logs)
            printf ""
            return
        fi
        
        log_info "Transacción enviada. Hash: $TX_HASH" >&2
        log_info "Esperando confirmación (máximo 5 segundos)..." >&2
        
        # Esperar a que la transacción sea minada (con timeout más corto)
        local max_attempts=5
        local attempt=0
        local receipt_ready=false
        
        while [ $attempt -lt $max_attempts ]; do
            if timeout 2 cast receipt "$TX_HASH" --rpc-url "http://127.0.0.1:$ANVIL_PORT" >/dev/null 2>&1; then
                receipt_ready=true
                break
            fi
            attempt=$((attempt + 1))
            if [ $attempt -lt $max_attempts ]; then
                sleep 1
            fi
        done
        
        if [ "$receipt_ready" = false ]; then
            log_warning "No se pudo obtener el receipt después de $max_attempts intentos (timeout)." >&2
            log_info "Intentando obtener dirección desde el factory directamente..." >&2
            
            # Intentar obtener desde el factory sin el receipt (con timeout)
            EURX_ADDRESS=$(timeout 5 cast call "$SUPER_TOKEN_FACTORY" \
                "getSuperToken(address)(address)" \
                "$eur_address" \
                --rpc-url "http://127.0.0.1:$ANVIL_PORT" 2>/dev/null | \
                grep -oE '0x[a-fA-F0-9]{40}' | head -n 1 || echo "")
            
            if [ -n "$EURX_ADDRESS" ] && [ "$EURX_ADDRESS" != "0x0000000000000000000000000000000000000000" ]; then
                log_success "EURx Super Token encontrado en factory: $EURX_ADDRESS" >&2
                printf "%s\n" "$EURX_ADDRESS"
                return
            fi
            
            log_warning "No se pudo obtener la dirección automáticamente (timeout)." >&2
            log_info "La transacción fue enviada (hash: $TX_HASH)" >&2
            log_info "Puedes crear el EURx desde el frontend (más confiable)." >&2
            # Imprimir cadena vacía a stdout (sin logs)
            printf ""
            return
        fi
        
        log_info "Extrayendo dirección del EURx desde los eventos..." >&2
        
        # Obtener el receipt de la transacción usando cast (con timeout)
        RECEIPT_OUTPUT=$(mktemp)
        if ! timeout 5 cast receipt "$TX_HASH" --rpc-url "http://127.0.0.1:$ANVIL_PORT" > "$RECEIPT_OUTPUT" 2>&1; then
            log_warning "No se pudo obtener el receipt de la transacción." >&2
            rm -f "$RECEIPT_OUTPUT"
            
            # Intentar obtener desde el factory como fallback
            EURX_ADDRESS=$(cast call "$SUPER_TOKEN_FACTORY" \
                "getSuperToken(address)(address)" \
                "$eur_address" \
                --rpc-url "http://127.0.0.1:$ANVIL_PORT" 2>/dev/null | \
                grep -oE '0x[a-fA-F0-9]{40}' | head -n 1 || echo "")
            
            if [ -n "$EURX_ADDRESS" ] && [ "$EURX_ADDRESS" != "0x0000000000000000000000000000000000000000" ]; then
                log_success "EURx Super Token encontrado en factory: $EURX_ADDRESS" >&2
                printf "%s\n" "$EURX_ADDRESS"
                return
            fi
            
            echo ""
            return
        fi
        
        # Buscar la dirección del EURx en los logs del receipt
        # El evento SuperTokenCreated tiene la dirección del token como primer topic indexado
        EURX_ADDRESS=$(grep -A 20 "logs" "$RECEIPT_OUTPUT" 2>/dev/null | \
            grep -oE '0x[a-fA-F0-9]{40}' | \
            grep -v "$eur_address" | grep -v "$SUPER_TOKEN_FACTORY" | \
            grep -v "0x0000000000000000000000000000000000000000" | head -n 1 || echo "")
        
        rm -f "$RECEIPT_OUTPUT"
        
        # Si no encontramos en los logs, intentar obtener desde el factory (con timeout)
        if [ -z "$EURX_ADDRESS" ]; then
            log_info "No se encontró en logs, intentando obtener desde el factory..." >&2
            EURX_ADDRESS=$(timeout 5 cast call "$SUPER_TOKEN_FACTORY" \
                "getSuperToken(address)(address)" \
                "$eur_address" \
                --rpc-url "http://127.0.0.1:$ANVIL_PORT" 2>/dev/null | \
                grep -oE '0x[a-fA-F0-9]{40}' | head -n 1 || echo "")
        fi
        
        if [ -n "$EURX_ADDRESS" ] && [ "$EURX_ADDRESS" != "$eur_address" ] && [ "$EURX_ADDRESS" != "0x0000000000000000000000000000000000000000" ]; then
            log_success "EURx Super Token creado en: $EURX_ADDRESS" >&2
            printf "%s\n" "$EURX_ADDRESS"
        else
            log_warning "No se pudo extraer la dirección de EURx automáticamente." >&2
            log_info "La transacción fue enviada (hash: $TX_HASH) pero no se pudo obtener la dirección." >&2
            log_info "Puedes:" >&2
            log_info "  1. Verificar la transacción en Anvil" >&2
            log_info "  2. Crear el EURx desde el frontend (más confiable)" >&2
            log_info "  3. Usar: cast call $SUPER_TOKEN_FACTORY \"getSuperToken(address)(address)\" $eur_address --rpc-url http://127.0.0.1:$ANVIL_PORT" >&2
            # Imprimir cadena vacía a stdout (sin logs)
            printf ""
        fi
    else
        log_warning "cast no está disponible." >&2
        log_info "Por favor, crea el EURx desde el frontend usando el SDK de Superfluid." >&2
        echo ""
    fi
}


# Función para crear/actualizar archivo .env
update_env_file() {
    local eur_address=$1
    local eurx_address=$2
    
    log_info "Actualizando archivo .env.local..." >&2
    
    # Crear un archivo temporal limpio
    local temp_file=$(mktemp)
    
    # Escribir las variables de entorno directamente al archivo temporal
    # Usar printf para mayor control y evitar problemas con echo
    printf "# Superfluid EUR Streaming - Environment Variables\n" > "$temp_file"
    printf "# Generated by deploy.sh - %s\n\n" "$(date '+%Y-%m-%d %H:%M:%S')" >> "$temp_file"
    printf "NEXT_PUBLIC_EUR_ADDRESS=%s\n" "$eur_address" >> "$temp_file"
    if [ -n "$eurx_address" ]; then
        # Limpiar la dirección de EURx de cualquier código ANSI o espacios
    local clean_eurx_address=$(echo "$eurx_address" | sed 's/\x1b\[[0-9;]*m//g' | tr -d '[:space:]' | grep -oE '^0x[a-fA-F0-9]{40}$' || echo "")
    
    if [ -n "$clean_eurx_address" ] && [ "$clean_eurx_address" != "$eur_address" ]; then
        printf "NEXT_PUBLIC_EURX_ADDRESS=%s\n" "$clean_eurx_address" >> "$temp_file"
    else
        printf "NEXT_PUBLIC_EURX_ADDRESS=\n" >> "$temp_file"
    fi
    else
        printf "NEXT_PUBLIC_EURX_ADDRESS=\n" >> "$temp_file"
    fi
    printf "NEXT_PUBLIC_RPC_URL=http://127.0.0.1:%s\n" "$ANVIL_PORT" >> "$temp_file"
    
    # Limpiar la dirección de EURx de cualquier código ANSI o espacios antes de escribir
    local clean_eurx_address=""
    if [ -n "$eurx_address" ]; then
        clean_eurx_address=$(echo "$eurx_address" | sed 's/\x1b\[[0-9;]*m//g' | tr -d '[:space:]' | grep -oE '^0x[a-fA-F0-9]{40}$' || echo "")
    fi
    
    if [ -n "$clean_eurx_address" ] && [ "$clean_eurx_address" != "$eur_address" ]; then
        printf "NEXT_PUBLIC_EURX_ADDRESS=%s\n" "$clean_eurx_address" >> "$temp_file"
    else
        printf "NEXT_PUBLIC_EURX_ADDRESS=\n" >> "$temp_file"
    fi
    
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
               [[ ! "$line" =~ ^NEXT_PUBLIC_ANVIL_PRIVATE_KEY= ]] && \
               [[ "$line" =~ ^[A-Z_]+= ]]; then
                printf "%s\n" "$line" >> "$temp_file"
            fi
        done < "$ENV_FILE"
    fi
    
    # Mover el archivo temporal al archivo final
    mv "$temp_file" "$ENV_FILE"
    
    log_success "Archivo .env.local actualizado correctamente" >&2
    log_info "Variables configuradas:" >&2
    printf "   NEXT_PUBLIC_EUR_ADDRESS=%s\n" "$eur_address" >&2
    if [ -n "$eurx_address" ]; then
        printf "   NEXT_PUBLIC_EURX_ADDRESS=%s\n" "$eurx_address" >&2
    else
        printf "   NEXT_PUBLIC_EURX_ADDRESS=(vacío - crear manualmente)\n" >&2
    fi
    printf "   NEXT_PUBLIC_RPC_URL=http://127.0.0.1:%s\n" "$ANVIL_PORT" >&2
    printf "   NEXT_PUBLIC_ANVIL_PRIVATE_KEY=%s\n" "$PRIVATE_KEY" >&2
    
    # También actualizar el archivo de configuración web3.ts
    update_web3_config "$eur_address"
}

# Función para actualizar web3.ts con la dirección del contrato
update_web3_config() {
    local eur_address=$1
    local web3_config="$WEB_DIR/src/config/web3.ts"
    
    log_info "Actualizando web3.ts con la dirección del contrato..." >&2
    
    if [ -f "$web3_config" ]; then
        # Actualizar la dirección EUR en el archivo usando un método más robusto
        if grep -q "EUR: process.env.NEXT_PUBLIC_EUR_ADDRESS" "$web3_config"; then
            # Usar perl si está disponible, sino usar sed con delimitador diferente
            if command -v perl &> /dev/null; then
                perl -i -pe "s|EUR: process\.env\.NEXT_PUBLIC_EUR_ADDRESS \|\| '[^']*'|EUR: process.env.NEXT_PUBLIC_EUR_ADDRESS || '$eur_address'|" "$web3_config" 2>/dev/null
            else
                # Usar sed con delimitador @ para evitar problemas con caracteres especiales
                sed -i.bak "s@EUR: process.env.NEXT_PUBLIC_EUR_ADDRESS || '[^']*'@EUR: process.env.NEXT_PUBLIC_EUR_ADDRESS || '$eur_address'@" "$web3_config" 2>/dev/null
                rm -f "$web3_config.bak" 2>/dev/null || true
            fi
            log_success "web3.ts actualizado" >&2
        else
            log_warning "No se encontró la línea EUR en web3.ts, usando solo variables de entorno" >&2
        fi
    else
        log_warning "No se encontró web3.ts, se usará la variable de entorno" >&2
    fi
}

# Función para instalar dependencias del frontend
install_dependencies() {
    log_info "Verificando dependencias del frontend..."
    
    cd "$WEB_DIR"
    
    if [ ! -d "node_modules" ]; then
        log_info "Instalando dependencias de npm..."
        npm install
        log_success "Dependencias instaladas"
    else
        log_info "Dependencias ya instaladas"
    fi
}

# Función para iniciar el proyecto web
start_web() {
    log_info "Iniciando proyecto web..."
    
    cd "$WEB_DIR"
    
    # Verificar si Next.js ya está corriendo
    if lsof -Pi :3000 -sTCP:LISTEN -t >/dev/null 2>&1 ; then
        log_warning "El puerto 3000 ya está en uso. El servidor web puede estar corriendo."
        log_info "Puedes acceder a http://localhost:3000"
        return 0
    fi
    
    log_info "Iniciando servidor de desarrollo de Next.js..."
    log_success "El servidor web se iniciará en http://localhost:3000"
    log_info "Presiona Ctrl+C para detener el servidor"
    
    # Iniciar en background y mostrar el log
    npm run dev
}

# Función principal
main() {
    log_info "=== Script de Deployment Superfluid EUR Streaming ==="
    log_info "Directorio del proyecto: $PROJECT_ROOT"
    
    # 1. Verificar/Iniciar Anvil
    if ! check_anvil; then
        start_anvil || exit 1
    fi
    
    # Esperar un poco más para asegurar que Anvil esté completamente listo
    sleep 3
    
    # 2. Desplegar contrato
    EUR_ADDRESS=$(deploy_contract)
    if [ -z "$EUR_ADDRESS" ]; then
        log_error "Fallo en el deployment del contrato"
        exit 1
    fi
    
    # 3. Crear Super Token EURx
    # Nota: create_eurx tiene timeouts internos, pero si se queda colgado, 
    # el usuario puede cancelar con Ctrl+C y crear EURx desde el frontend
    log_info "Intentando crear EURx (esto puede tomar unos segundos o fallar)..." >&2
    log_info "Si se queda colgado, presiona Ctrl+C y crea EURx desde el frontend." >&2
    EURX_ADDRESS=$(create_eurx "$EUR_ADDRESS" || echo "")
    
    # 4. Actualizar variables de entorno
    update_env_file "$EUR_ADDRESS" "$EURX_ADDRESS"
    
    # 5. Instalar dependencias
    install_dependencies
    
    # 6. Mostrar resumen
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
    
    # 7. Iniciar web si se solicita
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
