#!/bin/bash

# Script de deployment para SafeWallet
# Gestiona Foundry/Anvil, configuración de variables y despliegue

set -e  # Salir si hay errores

# Colores para output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Directorio base del proyecto
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$PROJECT_ROOT"

# Funciones de utilidad
log_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

log_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

log_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

log_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Verificar si Anvil está corriendo
check_anvil_running() {
    if lsof -Pi :8545 -sTCP:LISTEN -t >/dev/null ; then
        return 0
    else
        return 1
    fi
}

# Detener Anvil si está corriendo
stop_anvil() {
    log_info "Deteniendo Anvil..."
    pkill -f "anvil" || true
    sleep 2
    log_success "Anvil detenido"
}

# Iniciar Anvil
start_anvil() {
    log_info "Iniciando Anvil..."
    
    # Verificar si Anvil está instalado
    if ! command -v anvil &> /dev/null; then
        log_error "Anvil no está instalado."
        log_info "Instala Foundry ejecutando: curl -L https://foundry.paradigm.xyz | bash"
        log_info "Luego ejecuta: foundryup"
        log_error "O instala manualmente con: cargo install --git https://github.com/foundry-rs/foundry foundry-cli anvil --locked"
        exit 1
    fi
    
    # Iniciar Anvil en background
    anvil --host 0.0.0.0 --port 8545 > anvil.log 2>&1 &
    ANVIL_PID=$!
    
    # Esperar a que Anvil esté listo
    log_info "Esperando a que Anvil esté listo..."
    for i in {1..30}; do
        if curl -s http://localhost:8545 > /dev/null 2>&1; then
            log_success "Anvil iniciado correctamente (PID: $ANVIL_PID)"
            echo $ANVIL_PID > .anvil.pid
            return 0
        fi
        sleep 1
    done
    
    log_error "Anvil no pudo iniciarse"
    exit 1
}

# Reiniciar Anvil
restart_anvil() {
    log_info "Reiniciando Anvil..."
    stop_anvil
    start_anvil
}

# Configurar variables de entorno
setup_env() {
    log_info "Configurando variables de entorno..."
    
    # Crear archivo .env si no existe
    if [ ! -f .env ]; then
        cat > .env << EOF
# SafeWallet Configuration
RPC_URL=http://localhost:8545
CHAIN_ID=31337
NETWORK_NAME=Anvil Local
MNEMONIC=test test test test test test test test test test test junk
NUM_ACCOUNTS=5
EOF
        log_success "Archivo .env creado"
    else
        log_info "Archivo .env ya existe"
    fi
    
    # Cargar variables de entorno
    export $(cat .env | grep -v '^#' | xargs)
    log_success "Variables de entorno cargadas"
}

# Build de la extensión
build_extension() {
    log_info "Construyendo extensión..."
    
    # Instalar dependencias si es necesario
    if [ ! -d "node_modules" ]; then
        log_info "Instalando dependencias..."
        npm install
    fi
    
    # Build
    npm run build
    
    if [ $? -eq 0 ]; then
        log_success "Extensión construida correctamente en dist/"
    else
        log_error "Error al construir la extensión"
        exit 1
    fi
}

# Mostrar ayuda
show_help() {
    cat << EOF
SafeWallet Deployment Script

Uso: ./scripts/deploy.sh [COMANDO]

Comandos disponibles:
    start       - Iniciar Anvil (blockchain local)
    stop        - Detener Anvil
    restart     - Reiniciar Anvil
    build       - Construir la extensión
    setup       - Configurar variables de entorno
    deploy      - Desplegar todo (setup + build)
    full        - Inicio completo (setup + start + build)
    help        - Mostrar esta ayuda

Ejemplos:
    ./scripts/deploy.sh start      # Solo iniciar Anvil
    ./scripts/deploy.sh build      # Solo construir extensión
    ./scripts/deploy.sh full       # Setup completo y desplegar
    ./scripts/deploy.sh restart    # Reiniciar Anvil

EOF
}

# Función principal
main() {
    case "${1:-help}" in
        start)
            if check_anvil_running; then
                log_warning "Anvil ya está corriendo"
            else
                start_anvil
            fi
            ;;
        stop)
            if check_anvil_running; then
                stop_anvil
            else
                log_warning "Anvil no está corriendo"
            fi
            ;;
        restart)
            restart_anvil
            ;;
        build)
            setup_env
            build_extension
            ;;
        setup)
            setup_env
            ;;
        deploy)
            setup_env
            build_extension
            log_success "Deployment completado"
            log_info "Cargar extensión desde dist/ en Chrome"
            ;;
        full)
            setup_env
            if ! check_anvil_running; then
                start_anvil
            fi
            build_extension
            log_success "Setup completo realizado"
            log_info "Anvil corriendo en http://localhost:8545"
            log_info "Cargar extensión desde dist/ en Chrome"
            ;;
        help|--help|-h)
            show_help
            ;;
        *)
            log_error "Comando desconocido: $1"
            show_help
            exit 1
            ;;
    esac
}

# Ejecutar función principal
main "$@"

