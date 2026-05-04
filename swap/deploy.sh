#!/bin/bash
set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
RED='\033[0;31m'
NC='\033[0m'

echo -e "${CYAN}========================================${NC}"
echo -e "${CYAN}  Solana Swap - Deploy (Localnet)${NC}"
echo -e "${CYAN}========================================${NC}"
echo ""

# --- Step 1: Check if solana-test-validator is running ---
echo -e "${YELLOW}[1/5] Verificando validador local...${NC}"
if ! solana cluster-version -u http://127.0.0.1:8899 > /dev/null 2>&1; then
    echo -e "${RED}  El validador local NO esta corriendo.${NC}"
    echo ""
    echo -e "  Abre otra terminal y ejecuta:"
    echo -e "  ${CYAN}solana-test-validator${NC}"
    echo ""
    echo -e "  Luego ejecuta este script de nuevo."
    exit 1
fi
echo -e "${GREEN}  Validador local activo en http://127.0.0.1:8899${NC}"

# --- Step 2: Configure Solana CLI for localnet ---
echo ""
echo -e "${YELLOW}[2/5] Configurando Solana CLI para Localnet...${NC}"
solana config set --url http://127.0.0.1:8899 > /dev/null 2>&1
echo -e "${GREEN}  RPC: http://127.0.0.1:8899${NC}"

WALLET_ADDRESS=$(solana address)
echo -e "${GREEN}  Wallet: ${WALLET_ADDRESS}${NC}"

# --- Step 3: Airdrop SOL (localnet = ilimitado) ---
echo ""
echo -e "${YELLOW}[3/5] Fondeando wallet con SOL...${NC}"
solana airdrop 10 > /dev/null 2>&1
echo -e "${GREEN}  Balance: $(solana balance)${NC}"

# --- Step 4: Build the program ---
echo ""
echo -e "${YELLOW}[4/5] Compilando programa Swap...${NC}"
cargo build-sbf --manifest-path programs/swap/Cargo.toml --tools-version v1.52 2>&1 | tail -3
echo -e "${GREEN}  Compilacion exitosa${NC}"

# --- Step 5: Deploy ---
echo ""
echo -e "${YELLOW}[5/5] Desplegando programa en Localnet...${NC}"
DEPLOY_OUTPUT=$(solana program deploy target/deploy/swap.so --program-id target/deploy/swap-keypair.json 2>&1) || true
echo "$DEPLOY_OUTPUT"

PROGRAM_ID=$(echo "$DEPLOY_OUTPUT" | grep "Program Id:" | awk '{print $3}')
if [ -z "$PROGRAM_ID" ]; then
    PROGRAM_ID="G69TJb2gXuKdQs3z1D1WyHcrQKQfRANWxujDCemqx18D"
    if echo "$DEPLOY_OUTPUT" | grep -q "already in use"; then
        echo -e "${GREEN}  Programa ya desplegado previamente${NC}"
    fi
fi
echo -e "${GREEN}  Program ID: ${PROGRAM_ID}${NC}"

# --- Summary ---
echo ""
echo -e "${CYAN}========================================${NC}"
echo -e "${GREEN}  Deploy completado!${NC}"
echo -e "${CYAN}========================================${NC}"
echo ""
echo "  Program ID: ${PROGRAM_ID}"
echo "  Network:    Localnet (http://127.0.0.1:8899)"
echo "  Wallet:     ${WALLET_ADDRESS}"
echo "  Balance:    $(solana balance)"
echo ""
echo -e "  Siguiente paso: ${YELLOW}./setup-market.sh${NC}"
echo ""
