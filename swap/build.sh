#!/bin/bash
set -e

echo "Building swap program with platform-tools v1.52..."
cargo build-sbf --manifest-path programs/swap/Cargo.toml --tools-version v1.52

echo ""
echo "Build complete! Deploy with:"
echo "  solana program deploy target/deploy/swap.so"
