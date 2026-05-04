#!/bin/bash
set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
SWAP_DIR="$(dirname "$SCRIPT_DIR")/swap"
DATA_FILE="${SWAP_DIR}/.market-data"

echo -e "${CYAN}========================================${NC}"
echo -e "${CYAN}  Solana Swap - Frontend (Localnet)${NC}"
echo -e "${CYAN}========================================${NC}"
echo ""

# --- Step 1: Create .env.local for localnet ---
echo -e "${YELLOW}[1/3] Configurando .env.local para Localnet...${NC}"
cat > "${SCRIPT_DIR}/.env.local" <<EOF
NEXT_PUBLIC_SOLANA_RPC_URL=http://127.0.0.1:8899
EOF
echo -e "${GREEN}  .env.local creado (Localnet RPC: http://127.0.0.1:8899)${NC}"

# --- Step 2: Install dependencies ---
echo ""
echo -e "${YELLOW}[2/3] Verificando dependencias...${NC}"
if [ ! -d "${SCRIPT_DIR}/node_modules" ]; then
    echo "  Instalando dependencias..."
    cd "$SCRIPT_DIR" && yarn install
else
    echo -e "${GREEN}  Dependencias OK${NC}"
fi

# --- Step 3: Show market data if available ---
echo ""
if [ -f "$DATA_FILE" ]; then
    source "$DATA_FILE"
    echo -e "${CYAN}  ----------------------------------------${NC}"
    echo -e "${CYAN}  Datos del mercado:${NC}"
    echo -e "  Token A Mint: ${GREEN}${MINT_A}${NC}"
    echo -e "  Token B Mint: ${GREEN}${MINT_B}${NC}"
    echo -e "${CYAN}  ----------------------------------------${NC}"
    echo ""
    echo "  Copia y pega estas direcciones en el frontend."
    echo ""
fi

# --- Start ---
echo -e "${YELLOW}[3/3] Iniciando frontend...${NC}"
echo ""
echo -e "  ${GREEN}Abre en el navegador: ${CYAN}http://localhost:3000${NC}"
echo ""
echo "  Pasos:"
echo "  1. Click 'Select Wallet' -> Phantom (Devnet/Localhost)"
echo "  2. Aprobar conexion"
echo "  3. Pegar Token Mint A y Token Mint B"
echo "  4. Intercambiar!"
echo ""
echo -e "  ${YELLOW}Presiona Ctrl+C para detener${NC}"
echo ""

cd "$SCRIPT_DIR" && yarn dev
