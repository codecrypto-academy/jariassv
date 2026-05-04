#!/bin/bash
set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
RED='\033[0;31m'
NC='\033[0m'

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
DATA_FILE="${SCRIPT_DIR}/.market-data"

echo -e "${CYAN}========================================${NC}"
echo -e "${CYAN}  Solana Swap - Setup Market (Localnet)${NC}"
echo -e "${CYAN}========================================${NC}"
echo ""

# --- Step 1: Create Token A ---
echo -e "${YELLOW}[1/5] Creando Token A...${NC}"
MINT_A_OUTPUT=$(spl-token create-token 2>&1)
export MINT_A=$(echo "$MINT_A_OUTPUT" | grep -oP 'Creating token \K[A-Za-z0-9]+')
if [ -z "$MINT_A" ]; then
    echo -e "${RED}  Error al crear Token A${NC}"
    echo "$MINT_A_OUTPUT"
    exit 1
fi
echo -e "${GREEN}  Token A Mint: ${MINT_A}${NC}"

# --- Step 2: Create Token B ---
echo ""
echo -e "${YELLOW}[2/5] Creando Token B...${NC}"
MINT_B_OUTPUT=$(spl-token create-token 2>&1)
export MINT_B=$(echo "$MINT_B_OUTPUT" | grep -oP 'Creating token \K[A-Za-z0-9]+')
if [ -z "$MINT_B" ]; then
    echo -e "${RED}  Error al crear Token B${NC}"
    echo "$MINT_B_OUTPUT"
    exit 1
fi
echo -e "${GREEN}  Token B Mint: ${MINT_B}${NC}"

# --- Step 3: Create accounts and mint ---
echo ""
echo -e "${YELLOW}[3/5] Creando cuentas de token y minteando...${NC}"
spl-token create-account "$MINT_A" 2>&1 | grep -v "^$" | head -1
spl-token create-account "$MINT_B" 2>&1 | grep -v "^$" | head -1
echo "  Cuentas creadas"

spl-token mint "$MINT_A" 1000 2>&1 | head -1
spl-token mint "$MINT_B" 1000 2>&1 | head -1
echo -e "${GREEN}  1000 Token A y 1000 Token B minteados${NC}"

# --- Step 4: Initialize market on-chain ---
echo ""
echo -e "${YELLOW}[4/5] Inicializando mercado on-chain...${NC}"
export RPC_URL="http://127.0.0.1:8899"
INIT_OUTPUT=$(cd "$SCRIPT_DIR" && npx ts-node init-market.ts 2>&1)
echo "$INIT_OUTPUT"

MARKET=$(echo "$INIT_OUTPUT" | grep "^MARKET=" | cut -d'=' -f2)
VAULT_A=$(echo "$INIT_OUTPUT" | grep "^VAULT_A=" | cut -d'=' -f2)
VAULT_B=$(echo "$INIT_OUTPUT" | grep "^VAULT_B=" | cut -d'=' -f2)

if [ -z "$MARKET" ]; then
    echo -e "${RED}  Error al inicializar mercado${NC}"
    exit 1
fi

# --- Step 5: Add liquidity ---
echo ""
echo -e "${YELLOW}[5/5] Agregando liquidez (500 de cada token)...${NC}"
spl-token transfer "$MINT_A" 500 "$VAULT_A" --fund-recipient --allow-unfunded-recipient 2>&1 | head -1
echo "  500 Token A -> Vault A"
spl-token transfer "$MINT_B" 500 "$VAULT_B" --fund-recipient --allow-unfunded-recipient 2>&1 | head -1
echo -e "${GREEN}  500 Token B -> Vault B${NC}"

# --- Save data ---
cat > "$DATA_FILE" <<EOF
MINT_A=${MINT_A}
MINT_B=${MINT_B}
MARKET=${MARKET}
VAULT_A=${VAULT_A}
VAULT_B=${VAULT_B}
EOF

# --- Summary ---
echo ""
echo -e "${CYAN}========================================${NC}"
echo -e "${GREEN}  Mercado creado exitosamente!${NC}"
echo -e "${CYAN}========================================${NC}"
echo ""
echo "  Token A Mint: ${MINT_A}"
echo "  Token B Mint: ${MINT_B}"
echo "  Market PDA:   ${MARKET}"
echo "  Vault A:      ${VAULT_A}"
echo "  Vault B:      ${VAULT_B}"
echo ""
echo "  Precio:  1.0 (6 decimales)"
echo "  Fee:     0.3%"
echo "  Liquidez: 500 A + 500 B"
echo ""
echo -e "  ${YELLOW}Datos guardados en: ${DATA_FILE}${NC}"
echo ""
echo -e "  Siguiente paso: ${YELLOW}cd ../frontend && ./start.sh${NC}"
echo ""
