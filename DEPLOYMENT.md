# 🚀 Deployment Guide

This guide covers deploying the Solana Raffle program to different networks and environments.

## 📋 Prerequisites

Before deploying, ensure you have:

- [Solana CLI](https://docs.solana.com/cli/install-solana-cli-tools) installed and configured
- [Anchor Framework](https://www.anchor-lang.com/docs/installation) installed
- Sufficient SOL balance for deployment (2+ SOL recommended)
- Proper wallet configuration

## 🔧 Pre-Deployment Setup

### 1. Configure Solana CLI

```bash
# Set network (devnet for testing, mainnet-beta for production)
solana config set --url devnet

# Verify configuration
solana config get
```

### 2. Setup Wallet

```bash
# Create new wallet (if needed)
solana-keygen new --outfile ~/.config/solana/id.json

# Or use existing wallet
solana config set --keypair ~/.config/solana/id.json

# Check wallet balance
solana balance
```

### 3. Request Airdrop (Devnet Only)

```bash
# Request SOL for testing
solana airdrop 2
```

## 🌐 Network Configurations

### Devnet (Recommended for Testing)

```toml
# Anchor.toml
[programs.devnet]
solana_raffle = "Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkg476zPFsLnS"

[provider]
cluster = "Devnet"
wallet = "~/.config/solana/id.json"
```

### Mainnet (Production)

```toml
# Anchor.toml
[programs.mainnet]
solana_raffle = "YOUR_MAINNET_PROGRAM_ID"

[provider]
cluster = "Mainnet"
wallet = "~/.config/solana/id.json"
```

### Localnet (Development)

```toml
# Anchor.toml
[programs.localnet]
solana_raffle = "Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkg476zPFsLnS"

[provider]
cluster = "Localnet"
wallet = "~/.config/solana/id.json"
```

## 🚀 Deployment Methods

### Method 1: Automated Script (Recommended)

```bash
# Make script executable
chmod +x scripts/build-and-deploy.sh

# Run deployment
./scripts/build-and-deploy.sh
```

The script will:
- Check prerequisites
- Clean previous builds
- Build the program
- Deploy to configured network
- Run tests
- Display deployment summary

### Method 2: Manual Deployment

```bash
# 1. Build the program
anchor build

# 2. Deploy
anchor deploy

# 3. Verify deployment
ts-node scripts/deploy.ts deploy
```

### Method 3: Step-by-Step

```bash
# 1. Clean previous build
anchor clean

# 2. Build program
anchor build

# 3. Check build artifacts
ls -la target/deploy/

# 4. Deploy program
anchor deploy

# 5. Get program ID
anchor keys list

# 6. Verify on-chain
solana program show <PROGRAM_ID>
```

## 🔍 Verification

### 1. Check Program Deployment

```bash
# Get program info
solana program show <PROGRAM_ID>

# Expected output:
# Program Id: <PROGRAM_ID>
# Owner: BPFLoaderUpgradeab1e11111111111111111111111
# ProgramData Address: <PROGRAM_DATA_ADDRESS>
# Authority: <YOUR_WALLET_ADDRESS>
# Last Deployed In Slot: <SLOT_NUMBER>
# Data Length: <BYTES>
```

### 2. Run Verification Script

```bash
# Test basic functionality
ts-node scripts/deploy.ts deploy

# Create test raffle
ts-node scripts/deploy.ts test-raffle

# Create pNFT raffle
ts-node scripts/deploy.ts pnft-raffle
```

### 3. Run Tests

```bash
# Run all tests
anchor test

# Run tests on deployed program
anchor test --skip-local-validator
```

## 🔄 Upgrading Program

### Upgrade Authority Setup

```bash
# Set upgrade authority (if not already set)
solana program set-upgrade-authority <PROGRAM_ID> <NEW_AUTHORITY>

# Or set to null for immutable program
solana program set-upgrade-authority <PROGRAM_ID> --final
```

### Deploy Upgrade

```bash
# Build new version
anchor build

# Deploy upgrade
anchor upgrade target/deploy/solana_raffle.so

# Verify upgrade
solana program show <PROGRAM_ID>
```

## 🏗️ Production Deployment

### 1. Security Checklist

- [ ] Program ID is properly configured
- [ ] Upgrade authority is set appropriately
- [ ] All tests pass on target network
- [ ] Client SDK is updated with correct program ID
- [ ] Documentation is updated
- [ ] Monitoring is set up

### 2. Environment Variables

```bash
# Production environment
export SOLANA_NETWORK=mainnet-beta
export SOLANA_RPC_URL=https://api.mainnet-beta.solana.com
export PROGRAM_ID=YOUR_MAINNET_PROGRAM_ID
```

### 3. Client Configuration

```typescript
// Update client with production program ID
const client = new SolanaRaffleClient(
  connection,
  wallet,
  new PublicKey("YOUR_MAINNET_PROGRAM_ID")
);
```

## 📊 Monitoring

### 1. Program Metrics

```bash
# Monitor program activity
solana logs <PROGRAM_ID>

# Check program account
solana account <PROGRAM_ID>
```

### 2. Health Checks

```typescript
// Create health check script
async function healthCheck() {
  try {
    const client = new SolanaRaffleClient(connection, wallet);
    
    // Test basic operations
    const { rafflePda } = await client.createRaffle({
      ticketPrice: 0.001,
      maxTickets: 1,
      endTime: Date.now() + 60000,
      prizeType: 'sol'
    });
    
    console.log('✅ Health check passed');
    return true;
  } catch (error) {
    console.error('❌ Health check failed:', error);
    return false;
  }
}
```

## 🚨 Troubleshooting

### Common Issues

#### 1. Insufficient Balance

```bash
# Check balance
solana balance

# Request airdrop (devnet only)
solana airdrop 2
```

#### 2. Program Already Deployed

```bash
# Check existing deployment
solana program show <PROGRAM_ID>

# Upgrade if needed
anchor upgrade target/deploy/solana_raffle.so
```

#### 3. Build Failures

```bash
# Clean and rebuild
anchor clean
anchor build

# Check Rust version
rustc --version

# Update dependencies
cargo update
```

#### 4. Test Failures

```bash
# Run tests with verbose output
anchor test -- --nocapture

# Check test logs
anchor test --skip-local-validator
```

### Error Codes

| Error | Description | Solution |
|-------|-------------|----------|
| `InvalidEndTime` | Raffle end time is in the past | Set future end time |
| `InvalidTicketPrice` | Ticket price is zero | Set positive ticket price |
| `RaffleEnded` | Trying to join ended raffle | Check raffle status |
| `ExceedsMaxTickets` | Too many tickets requested | Reduce ticket count |

## 📝 Post-Deployment

### 1. Update Documentation

- Update program ID in README
- Update client examples
- Update deployment scripts

### 2. Notify Users

- Announce deployment
- Provide migration guide
- Share new program ID

### 3. Monitor

- Set up alerts
- Monitor transaction volume
- Track error rates

## 🔐 Security Considerations

### 1. Program Immutability

```bash
# Make program immutable (cannot be upgraded)
solana program set-upgrade-authority <PROGRAM_ID> --final
```

### 2. Authority Management

```bash
# Transfer authority to multisig
solana program set-upgrade-authority <PROGRAM_ID> <MULTISIG_ADDRESS>
```

### 3. Audit

- Consider professional audit before mainnet
- Review all code changes
- Test thoroughly on devnet

## 📞 Support

If you encounter issues during deployment:

1. Check this troubleshooting guide
2. Review Solana and Anchor documentation
3. Open an issue on GitHub
4. Join the community Discord

---

**⚠️ Important**: Always test thoroughly on devnet before deploying to mainnet. Once deployed to mainnet, the program cannot be easily modified.
