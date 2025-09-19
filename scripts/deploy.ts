import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { SolanaRaffle } from "../target/types/solana_raffle";
import { PublicKey, Keypair, SystemProgram } from "@solana/web3.js";
import { SolanaRaffleClient } from "../client";

/**
 * Deployment script for the Solana Raffle program
 */
async function deploy() {
  console.log("🚀 Starting Solana Raffle deployment...");
  
  // Setup provider
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const program = anchor.workspace.SolanaRaffle as Program<SolanaRaffle>;
  const programId = program.programId;

  console.log(`📋 Program ID: ${programId.toString()}`);
  console.log(`👤 Deployer: ${provider.wallet.publicKey.toString()}`);
  console.log(`🌐 Network: ${provider.connection.rpcEndpoint}`);

  try {
    // Check if program is already deployed
    const programInfo = await provider.connection.getAccountInfo(programId);
    
    if (programInfo) {
      console.log("✅ Program is already deployed!");
      console.log(`📊 Program data length: ${programInfo.data.length} bytes`);
      console.log(`👤 Program owner: ${programInfo.owner.toString()}`);
    } else {
      console.log("❌ Program not found. Please build and deploy first:");
      console.log("   anchor build");
      console.log("   anchor deploy");
      return;
    }

    // Test basic functionality
    console.log("\n🧪 Testing basic functionality...");
    
    const client = new SolanaRaffleClient(provider.connection, provider.wallet, programId);
    
    // Create a test raffle
    const testRaffleConfig = {
      ticketPrice: 0.01, // 0.01 SOL
      maxTickets: 10,
      endTime: Math.floor(Date.now() / 1000) + 300, // 5 minutes
      prizeType: 'sol' as const,
    };

    console.log("Creating test raffle...");
    const { rafflePda, escrowPda, tx } = await client.createRaffle(testRaffleConfig);
    
    console.log(`✅ Test raffle created successfully!`);
    console.log(`🎰 Raffle PDA: ${rafflePda.toString()}`);
    console.log(`🏦 Escrow PDA: ${escrowPda.toString()}`);
    console.log(`🔗 Transaction: ${tx}`);

    // Verify raffle was created
    const raffleInfo = await client.getRaffleInfo(rafflePda);
    console.log(`📊 Raffle info verified: ${raffleInfo.ticketsSold}/${raffleInfo.maxTickets} tickets`);

    // Test pNFT creation
    console.log("\n🎨 Testing pNFT creation...");
    const { metadataPda, tx: pnftTx } = await client.createPnftPrize(
      "Test pNFT",
      "TEST",
      "https://example.com/metadata.json"
    );
    
    console.log(`✅ Test pNFT created successfully!`);
    console.log(`🎨 Metadata PDA: ${metadataPda.toString()}`);
    console.log(`🔗 Transaction: ${pnftTx}`);

    console.log("\n🎉 Deployment verification completed successfully!");
    console.log("\n📝 Next steps:");
    console.log("1. Update your client code with the program ID");
    console.log("2. Test with your frontend application");
    console.log("3. Consider setting up monitoring and analytics");

  } catch (error) {
    console.error("❌ Deployment verification failed:", error);
    throw error;
  }
}

/**
 * Script to initialize a new raffle for testing
 */
async function createTestRaffle() {
  console.log("🎰 Creating test raffle...");
  
  const provider = anchor.AnchorProvider.env();
  const client = new SolanaRaffleClient(provider.connection, provider.wallet);

  const raffleConfig = {
    ticketPrice: 0.1,
    maxTickets: 100,
    endTime: Math.floor(Date.now() / 1000) + 3600, // 1 hour
    prizeType: 'sol' as const,
  };

  const { rafflePda, escrowPda, tx } = await client.createRaffle(raffleConfig);
  
  console.log(`✅ Test raffle created!`);
  console.log(`🎰 Raffle: ${rafflePda.toString()}`);
  console.log(`🏦 Escrow: ${escrowPda.toString()}`);
  console.log(`🔗 TX: ${tx}`);
  
  return { rafflePda, escrowPda };
}

/**
 * Script to create a pNFT raffle
 */
async function createPnftRaffle() {
  console.log("🎨 Creating pNFT raffle...");
  
  const provider = anchor.AnchorProvider.env();
  const client = new SolanaRaffleClient(provider.connection, provider.wallet);

  // First create the pNFT
  const { metadataPda } = await client.createPnftPrize(
    "Rare Digital Art #1",
    "RDA",
    "https://arweave.net/example-metadata-hash"
  );

  // Then create the raffle
  const raffleConfig = {
    ticketPrice: 0.05,
    maxTickets: 50,
    endTime: Math.floor(Date.now() / 1000) + 1800, // 30 minutes
    prizeType: 'pnft' as const,
  };

  const { rafflePda, escrowPda, tx } = await client.createRaffle(raffleConfig);
  
  console.log(`✅ pNFT raffle created!`);
  console.log(`🎨 pNFT: ${metadataPda.toString()}`);
  console.log(`🎰 Raffle: ${rafflePda.toString()}`);
  console.log(`🏦 Escrow: ${escrowPda.toString()}`);
  console.log(`🔗 TX: ${tx}`);
  
  return { metadataPda, rafflePda, escrowPda };
}

// CLI interface
async function main() {
  const args = process.argv.slice(2);
  const command = args[0];

  try {
    switch (command) {
      case 'deploy':
        await deploy();
        break;
      case 'test-raffle':
        await createTestRaffle();
        break;
      case 'pnft-raffle':
        await createPnftRaffle();
        break;
      default:
        console.log("Usage: ts-node scripts/deploy.ts [deploy|test-raffle|pnft-raffle]");
        console.log("\nCommands:");
        console.log("  deploy      - Verify deployment and test basic functionality");
        console.log("  test-raffle - Create a test SOL raffle");
        console.log("  pnft-raffle - Create a test pNFT raffle");
        break;
    }
  } catch (error) {
    console.error("💥 Script failed:", error);
    process.exit(1);
  }
}

if (require.main === module) {
  main();
}
