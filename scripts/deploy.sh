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
            return 0
        fi
        sleep 1
    done
    
    log_error "Anvil no respondió después de 30 segundos"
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
    forge script script/DeployEuro.s.sol:DeployEuroScript \
        --rpc-url http://127.0.0.1:$ANVIL_PORT \
        --private-key $PRIVATE_KEY \
        --broadcast \
        -vvv > "$TEMP_OUTPUT" 2>&1
    
    # Mostrar output relevante (sin todo el verbose) - redirigir a stderr para que no se mezcle
    log_info "Resultado del deployment:" >&2
    grep -E "(Euro token deployed|Deployer|Total supply)" "$TEMP_OUTPUT" 2>/dev/null | while IFS= read -r line; do
        printf "   %s\n" "$line" >&2
    done || true
    
    # Extraer la dirección del contrato del output
    # Buscar en el log de broadcast
    EUR_ADDRESS=$(grep -oE '0x[a-fA-F0-9]{40}' "$TEMP_OUTPUT" 2>/dev/null | tail -n 1 || echo "")
    
    # Si no se encuentra, buscar en el broadcast folder
    if [ -z "$EUR_ADDRESS" ]; then
        BROADCAST_FILE=$(find "$SC_DIR/broadcast" -name "run-latest.json" 2>/dev/null | head -n 1)
        if [ -n "$BROADCAST_FILE" ]; then
            EUR_ADDRESS=$(grep -oE '"contractAddress"[[:space:]]*:[[:space:]]*"0x[a-fA-F0-9]{40}"' "$BROADCAST_FILE" 2>/dev/null | grep -oE '0x[a-fA-F0-9]{40}' | head -n 1 || echo "")
        fi
    fi
    
    # Limpiar archivo temporal
    rm -f "$TEMP_OUTPUT"
    
    if [ -z "$EUR_ADDRESS" ]; then
        log_error "No se pudo extraer la dirección del contrato EUR" >&2
        log_error "Revisa el output del deployment arriba" >&2
        exit 1
    fi
    
    log_success "Contrato EUR desplegado en: $EUR_ADDRESS" >&2
    # SOLO imprimir la dirección a stdout (sin ningún log)
    printf "%s\n" "$EUR_ADDRESS"
}

# Función para crear el Super Token EURx
create_eurx() {
    local eur_address=$1
    
    log_info "Creando Super Token EURx..." >&2
    
    # Intentar usar cast directamente (más confiable)
    if command -v cast &> /dev/null; then
        log_info "Intentando crear EURx usando cast..." >&2
        
        # La función createERC20Wrapper puede tener diferentes firmas
        # Intentamos con la firma más común
        TEMP_OUTPUT=$(mktemp)
        
        # Primero, obtener el address del SuperTokenFactory
        SUPER_TOKEN_FACTORY="0x0422689cc4087b6B7280e0a7e7F655200ec86Ae1"
        
        # Intentar crear el wrapper
        # Nota: La función puede requerir parámetros adicionales como upgradability
        cast send "$SUPER_TOKEN_FACTORY" \
            "createERC20Wrapper(address,uint8,string,string,uint8)" \
            "$eur_address" \
            18 \
            "Super Euro" \
            "EURx" \
            1 \
            --rpc-url "http://127.0.0.1:$ANVIL_PORT" \
            --private-key "$PRIVATE_KEY" > "$TEMP_OUTPUT" 2>&1 || {
            
            # Si falla, intentar sin el parámetro upgradability
            log_info "Intentando con firma alternativa..." >&2
            cast send "$SUPER_TOKEN_FACTORY" \
                "createERC20Wrapper(address,uint8,string,string)" \
                "$eur_address" \
                18 \
                "Super Euro" \
                "EURx" \
                --rpc-url "http://127.0.0.1:$ANVIL_PORT" \
                --private-key "$PRIVATE_KEY" > "$TEMP_OUTPUT" 2>&1 || {
                log_warning "No se pudo crear EURx usando cast. Intentando con forge script..." >&2
                rm -f "$TEMP_OUTPUT"
                create_eurx_with_forge "$eur_address"
                return
            }
        }
        
        # Buscar la dirección del EURx en los eventos o logs
        # El EURx se crea y su dirección puede estar en los logs de la transacción
        EURX_ADDRESS=$(grep -oE '0x[a-fA-F0-9]{40}' "$TEMP_OUTPUT" 2>/dev/null | tail -n 1 || echo "")
        rm -f "$TEMP_OUTPUT"
        
        if [ -n "$EURX_ADDRESS" ] && [ "$EURX_ADDRESS" != "$eur_address" ]; then
            log_success "EURx Super Token creado en: $EURX_ADDRESS" >&2
            printf "%s\n" "$EURX_ADDRESS"
        else
            log_warning "No se pudo extraer la dirección de EURx de cast. Intentando con forge..." >&2
            create_eurx_with_forge "$eur_address"
        fi
    else
        log_warning "cast no está disponible. Intentando con forge script..." >&2
        create_eurx_with_forge "$eur_address"
    fi
}

# Función alternativa usando forge script
create_eurx_with_forge() {
    local eur_address=$1
    
    cd "$SC_DIR"
    
    # Exportar EUR_ADDRESS para el script
    export EUR_ADDRESS="$eur_address"
    export PRIVATE_KEY
    
    # Guardar output en archivo temporal
    TEMP_OUTPUT=$(mktemp)
    
    # Ejecutar script de creación de EURx
    forge script script/CreateEURx.s.sol:CreateEURxScript \
        --rpc-url http://127.0.0.1:$ANVIL_PORT \
        --private-key $PRIVATE_KEY \
        --broadcast \
        -vvv > "$TEMP_OUTPUT" 2>&1 || {
        log_warning "No se pudo crear EURx automáticamente." >&2
        log_info "Puedes crearlo manualmente desde el frontend o usando:" >&2
        log_info "  cast send 0x0422689cc4087b6B7280e0a7e7F655200ec86Ae1 \\" >&2
        log_info "    \"createERC20Wrapper(address,uint8,string,string,uint8)\" \\" >&2
        log_info "    $eur_address 18 \"Super Euro\" \"EURx\" 1 \\" >&2
        log_info "    --rpc-url http://127.0.0.1:$ANVIL_PORT --private-key \$PRIVATE_KEY" >&2
        rm -f "$TEMP_OUTPUT"
        echo ""
        return
    }
    
    # Extraer la dirección del EURx del output
    EURX_ADDRESS=$(grep -oE '0x[a-fA-F0-9]{40}' "$TEMP_OUTPUT" 2>/dev/null | tail -n 1 || echo "")
    
    # Si no se encuentra, buscar en el broadcast folder
    if [ -z "$EURX_ADDRESS" ]; then
        BROADCAST_FILE=$(find "$SC_DIR/broadcast" -name "run-latest.json" 2>/dev/null | head -n 1)
        if [ -n "$BROADCAST_FILE" ]; then
            EURX_ADDRESS=$(grep -oE '"contractAddress"[[:space:]]*:[[:space:]]*"0x[a-fA-F0-9]{40}"' "$BROADCAST_FILE" 2>/dev/null | grep -oE '0x[a-fA-F0-9]{40}' | tail -n 1 || echo "")
        fi
    fi
    
    # Limpiar archivo temporal
    rm -f "$TEMP_OUTPUT"
    
    if [ -n "$EURX_ADDRESS" ] && [ "$EURX_ADDRESS" != "$eur_address" ]; then
        log_success "EURx Super Token creado en: $EURX_ADDRESS" >&2
        printf "%s\n" "$EURX_ADDRESS"
    else
        log_warning "No se pudo crear EURx automáticamente." >&2
        log_info "Puedes crearlo manualmente desde el frontend." >&2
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
        printf "NEXT_PUBLIC_EURX_ADDRESS=%s\n" "$eurx_address" >> "$temp_file"
    else
        printf "NEXT_PUBLIC_EURX_ADDRESS=\n" >> "$temp_file"
    fi
    printf "NEXT_PUBLIC_RPC_URL=http://127.0.0.1:%s\n" "$ANVIL_PORT" >> "$temp_file"
    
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
    EURX_ADDRESS=$(create_eurx "$EUR_ADDRESS")
    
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
        echo "   • Contrato EURx: No creado (crear manualmente desde el frontend)"
    fi
    echo "   • Anvil: http://127.0.0.1:$ANVIL_PORT"
    if [ -n "$ANVIL_FORK_URL" ]; then
        echo "   • Fork de mainnet: Activado"
    else
        echo "   • Fork de mainnet: Desactivado (modo local)"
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
