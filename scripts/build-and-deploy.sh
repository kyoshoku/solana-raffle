#!/bin/bash

# Solana Raffle Build and Deploy Script
# This script builds the program and deploys it to the configured network

set -e

echo "🎰 Solana Raffle - Build and Deploy"
echo "==================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if Anchor is installed
if ! command -v anchor &> /dev/null; then
    print_error "Anchor CLI is not installed. Please install it first:"
    echo "  npm install -g @coral-xyz/anchor-cli"
    exit 1
fi

# Check if Solana CLI is installed
if ! command -v solana &> /dev/null; then
    print_error "Solana CLI is not installed. Please install it first:"
    echo "  sh -c \"\$(curl -sSfL https://release.solana.com/v1.17.0/install)\""
    exit 1
fi

# Check if we're in the right directory
if [ ! -f "Anchor.toml" ]; then
    print_error "Anchor.toml not found. Please run this script from the project root."
    exit 1
fi

# Get current network
NETWORK=$(anchor config get | grep "cluster" | awk '{print $2}' | tr -d '"')
print_status "Deploying to network: $NETWORK"

# Check wallet configuration
WALLET_PATH=$(anchor config get | grep "wallet" | awk '{print $2}' | tr -d '"')
if [ ! -f "$WALLET_PATH" ]; then
    print_error "Wallet file not found at: $WALLET_PATH"
    print_warning "Please configure your wallet in Anchor.toml or create a new one:"
    echo "  solana-keygen new --outfile ~/.config/solana/id.json"
    exit 1
fi

# Check wallet balance
WALLET_PUBKEY=$(solana address)
BALANCE=$(solana balance $WALLET_PUBKEY | awk '{print $1}')
print_status "Wallet: $WALLET_PUBKEY"
print_status "Balance: $BALANCE SOL"

# Check if we have enough SOL for deployment
if (( $(echo "$BALANCE < 2.0" | bc -l) )); then
    print_warning "Low balance detected. You may need more SOL for deployment."
    if [ "$NETWORK" = "devnet" ]; then
        print_status "Requesting airdrop..."
        solana airdrop 2 $WALLET_PUBKEY
        sleep 2
    fi
fi

# Clean previous build
print_status "Cleaning previous build..."
anchor clean

# Build the program
print_status "Building the program..."
if anchor build; then
    print_success "Build completed successfully!"
else
    print_error "Build failed!"
    exit 1
fi

# Deploy the program
print_status "Deploying the program..."
if anchor deploy; then
    print_success "Deployment completed successfully!"
else
    print_error "Deployment failed!"
    exit 1
fi

# Get the program ID
PROGRAM_ID=$(anchor config get | grep "solana_raffle" | awk '{print $3}' | tr -d '"')
print_success "Program deployed with ID: $PROGRAM_ID"

# Run tests
print_status "Running tests..."
if anchor test --skip-local-validator; then
    print_success "All tests passed!"
else
    print_warning "Some tests failed, but deployment was successful."
fi

# Generate TypeScript types
print_status "Generating TypeScript types..."
if [ -d "target/types" ]; then
    print_success "TypeScript types generated in target/types/"
else
    print_warning "TypeScript types not found. Run 'anchor build' to generate them."
fi

# Display next steps
echo ""
echo "🎉 Deployment Summary"
echo "===================="
echo "Program ID: $PROGRAM_ID"
echo "Network: $NETWORK"
echo "Wallet: $WALLET_PUBKEY"
echo ""
echo "📝 Next Steps:"
echo "1. Update your client code with the program ID: $PROGRAM_ID"
echo "2. Test the deployment: ts-node scripts/deploy.ts deploy"
echo "3. Create a test raffle: ts-node scripts/deploy.ts test-raffle"
echo "4. Build your frontend application"
echo ""
echo "🔗 Useful Commands:"
echo "  anchor test                    - Run all tests"
echo "  anchor test --skip-local-validator - Run tests on deployed program"
echo "  solana program show $PROGRAM_ID - Show program info"
echo "  anchor keys list              - List all program keys"
echo ""

print_success "Deployment completed! 🚀"
