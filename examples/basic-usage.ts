import { Connection, Keypair, PublicKey } from "@solana/web3.js";
import { AnchorProvider, Wallet } from "@coral-xyz/anchor";
import { SolanaRaffleClient, RaffleUtils } from "../client";

// Example usage of the Solana Raffle Client
async function main() {
  // Setup connection and wallet
  const connection = new Connection("https://api.devnet.solana.com", "confirmed");
  const wallet = new Wallet(Keypair.generate()); // In production, use a real wallet
  const provider = new AnchorProvider(connection, wallet, {});
  
  // Initialize client
  const raffleClient = new SolanaRaffleClient(connection, wallet);

  console.log("🎰 Solana Raffle Example");
  console.log("========================");

  try {
    // 1. Create a SOL raffle
    console.log("\n1. Creating a SOL raffle...");
    const solRaffleConfig = {
      ticketPrice: 0.1, // 0.1 SOL per ticket
      maxTickets: 100,
      endTime: Math.floor(Date.now() / 1000) + 3600, // 1 hour from now
      prizeType: 'sol' as const,
    };

    const { rafflePda: solRafflePda, escrowPda: solEscrowPda, tx: createTx } = 
      await raffleClient.createRaffle(solRaffleConfig);
    
    console.log(`✅ SOL Raffle created: ${solRafflePda.toString()}`);
    console.log(`📦 Escrow account: ${solEscrowPda.toString()}`);
    console.log(`🔗 Transaction: ${createTx}`);

    // 2. Join the raffle
    console.log("\n2. Joining the raffle...");
    const ticketCount = 5;
    const joinTx = await raffleClient.joinRaffle(solRafflePda, ticketCount);
    console.log(`✅ Joined raffle with ${ticketCount} tickets`);
    console.log(`🔗 Transaction: ${joinTx}`);

    // 3. Check raffle info
    console.log("\n3. Checking raffle information...");
    const raffleInfo = await raffleClient.getRaffleInfo(solRafflePda);
    console.log(`📊 Tickets sold: ${raffleInfo.ticketsSold}/${raffleInfo.maxTickets}`);
    console.log(`💰 Ticket price: ${RaffleUtils.formatSol(raffleInfo.ticketPrice.toNumber())} SOL`);
    console.log(`⏰ End time: ${new Date(raffleInfo.endTime.toNumber() * 1000).toLocaleString()}`);

    // 4. Check escrow balance
    const escrowBalance = await raffleClient.getEscrowBalance(solRafflePda);
    console.log(`🏦 Escrow balance: ${RaffleUtils.formatSol(escrowBalance)} SOL`);

    // 5. Create a pNFT
    console.log("\n4. Creating a pNFT prize...");
    const { metadataPda, tx: pnftTx } = await raffleClient.createPnftPrize(
      "Rare Digital Art",
      "RDA",
      "https://arweave.net/example-metadata-hash"
    );
    console.log(`✅ pNFT created: ${metadataPda.toString()}`);
    console.log(`🔗 Transaction: ${pnftTx}`);

    // 6. Create a pNFT raffle
    console.log("\n5. Creating a pNFT raffle...");
    const pnftRaffleConfig = {
      ticketPrice: 0.05, // 0.05 SOL per ticket
      maxTickets: 50,
      endTime: Math.floor(Date.now() / 1000) + 1800, // 30 minutes from now
      prizeType: 'pnft' as const,
    };

    const { rafflePda: pnftRafflePda, tx: pnftRaffleTx } = 
      await raffleClient.createRaffle(pnftRaffleConfig);
    
    console.log(`✅ pNFT Raffle created: ${pnftRafflePda.toString()}`);
    console.log(`🔗 Transaction: ${pnftRaffleTx}`);

    // 7. Get remaining tickets
    const remainingTickets = await raffleClient.getRemainingTickets(solRafflePda);
    console.log(`🎫 Remaining tickets: ${remainingTickets}`);

    // 8. Check if raffle has ended
    const isEnded = await raffleClient.isRaffleEnded(solRafflePda);
    console.log(`⏰ Raffle ended: ${isEnded}`);

    // 9. Get all raffles by authority
    const allRaffles = await raffleClient.getRafflesByAuthority(wallet.publicKey);
    console.log(`📋 Total raffles created: ${allRaffles.length}`);

    // 10. Get all pNFTs by authority
    const allPnfts = await raffleClient.getPnftsByAuthority(wallet.publicKey);
    console.log(`🎨 Total pNFTs created: ${allPnfts.length}`);

  } catch (error) {
    console.error("❌ Error:", error);
  }
}

// Example of drawing winner and claiming prize (for ended raffles)
async function drawAndClaimExample() {
  const connection = new Connection("https://api.devnet.solana.com", "confirmed");
  const wallet = new Wallet(Keypair.generate());
  const raffleClient = new SolanaRaffleClient(connection, wallet);

  console.log("\n🎲 Draw and Claim Example");
  console.log("=========================");

  try {
    // Create a raffle that has already ended
    const pastEndTime = Math.floor(Date.now() / 1000) - 1;
    const { rafflePda } = await raffleClient.createRaffle({
      ticketPrice: 0.1,
      maxTickets: 10,
      endTime: pastEndTime,
      prizeType: 'sol',
    });

    // Add some tickets
    await raffleClient.joinRaffle(rafflePda, 5);

    // Draw winner
    console.log("🎲 Drawing winner...");
    const drawTx = await raffleClient.drawWinner(rafflePda);
    console.log(`✅ Winner drawn: ${drawTx}`);

    // Get raffle info to see winner
    const raffleInfo = await raffleClient.getRaffleInfo(rafflePda);
    console.log(`🏆 Winner index: ${raffleInfo.winner}`);

    // Claim prize (this would be done by the actual winner)
    console.log("🎁 Claiming prize...");
    const claimTx = await raffleClient.claimPrize(rafflePda);
    console.log(`✅ Prize claimed: ${claimTx}`);

  } catch (error) {
    console.error("❌ Error in draw and claim:", error);
  }
}

// Run examples
if (require.main === module) {
  main()
    .then(() => drawAndClaimExample())
    .then(() => {
      console.log("\n🎉 Examples completed!");
      process.exit(0);
    })
    .catch((error) => {
      console.error("💥 Fatal error:", error);
      process.exit(1);
    });
}
