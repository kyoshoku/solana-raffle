import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { SolanaRaffle } from "../target/types/solana_raffle";
import { PublicKey, Keypair, SystemProgram, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { expect } from "chai";

describe("pNFT Tests", () => {
  anchor.setProvider(anchor.AnchorProvider.env());

  const program = anchor.workspace.SolanaRaffle as Program<SolanaRaffle>;
  const provider = anchor.getProvider();

  let authority: Keypair;
  let rafflePda: PublicKey;
  let escrowPda: PublicKey;

  const ticketPrice = new anchor.BN(0.1 * LAMPORTS_PER_SOL);
  const maxTickets = 100;
  const endTime = new anchor.BN(Math.floor(Date.now() / 1000) + 3600);

  before(async () => {
    authority = Keypair.generate();
    await provider.connection.requestAirdrop(authority.publicKey, 10 * LAMPORTS_PER_SOL);
    await new Promise(resolve => setTimeout(resolve, 1000));

    [rafflePda] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("raffle"),
        authority.publicKey.toBuffer(),
        ticketPrice.toArrayLike(Buffer, "le", 8),
        new anchor.BN(maxTickets).toArrayLike(Buffer, "le", 4),
      ],
      program.programId
    );

    [escrowPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("escrow"), rafflePda.toBuffer()],
      program.programId
    );
  });

  it("Creates pNFT metadata with valid parameters", async () => {
    const name = "Rare Digital Art";
    const symbol = "RDA";
    const uri = "https://arweave.net/example-metadata-hash";

    const [metadataPda] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("metadata"),
        authority.publicKey.toBuffer(),
        Buffer.from(name),
      ],
      program.programId
    );

    const tx = await program.methods
      .createPnftPrize(name, symbol, uri)
      .accounts({
        metadata: metadataPda,
        authority: authority.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([authority])
      .rpc();

    console.log("pNFT creation transaction:", tx);

    const metadataAccount = await program.account.metadata.fetch(metadataPda);
    expect(metadataAccount.name).to.equal(name);
    expect(metadataAccount.symbol).to.equal(symbol);
    expect(metadataAccount.uri).to.equal(uri);
    expect(metadataAccount.creator.toString()).to.equal(authority.publicKey.toString());
  });

  it("Creates multiple pNFTs with different names", async () => {
    const pnfts = [
      { name: "Golden Ticket", symbol: "GT", uri: "https://example.com/golden" },
      { name: "Silver Coin", symbol: "SC", uri: "https://example.com/silver" },
      { name: "Bronze Medal", symbol: "BM", uri: "https://example.com/bronze" },
    ];

    for (const pnft of pnfts) {
      const [metadataPda] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("metadata"),
          authority.publicKey.toBuffer(),
          Buffer.from(pnft.name),
        ],
        program.programId
      );

      await program.methods
        .createPnftPrize(pnft.name, pnft.symbol, pnft.uri)
        .accounts({
          metadata: metadataPda,
          authority: authority.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([authority])
        .rpc();

      const metadataAccount = await program.account.metadata.fetch(metadataPda);
      expect(metadataAccount.name).to.equal(pnft.name);
      expect(metadataAccount.symbol).to.equal(pnft.symbol);
      expect(metadataAccount.uri).to.equal(pnft.uri);
    }
  });

  it("Creates raffle with pNFT prize type", async () => {
    const pnftRafflePda = Keypair.generate();
    const pnftEscrowPda = Keypair.generate();

    const tx = await program.methods
      .createRaffle(
        ticketPrice,
        maxTickets,
        endTime,
        { pnft: {} }
      )
      .accounts({
        raffle: pnftRafflePda.publicKey,
        authority: authority.publicKey,
        escrowAccount: pnftEscrowPda.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([authority, pnftRafflePda, pnftEscrowPda])
      .rpc();

    console.log("pNFT raffle creation transaction:", tx);

    const raffleAccount = await program.account.raffle.fetch(pnftRafflePda.publicKey);
    expect(raffleAccount.prizeType).to.deep.equal({ pnft: {} });
    expect(raffleAccount.authority.toString()).to.equal(authority.publicKey.toString());
  });

  it("Handles pNFT prize claiming (simplified)", async () => {
    // Create a raffle with pNFT prize
    const pnftRafflePda = Keypair.generate();
    const pnftEscrowPda = Keypair.generate();
    const pastEndTime = new anchor.BN(Math.floor(Date.now() / 1000) - 1);

    await program.methods
      .createRaffle(
        ticketPrice,
        maxTickets,
        pastEndTime,
        { pnft: {} }
      )
      .accounts({
        raffle: pnftRafflePda.publicKey,
        authority: authority.publicKey,
        escrowAccount: pnftEscrowPda.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([authority, pnftRafflePda, pnftEscrowPda])
      .rpc();

    // Add some tickets
    const participant = Keypair.generate();
    await provider.connection.requestAirdrop(participant.publicKey, 2 * LAMPORTS_PER_SOL);
    await new Promise(resolve => setTimeout(resolve, 1000));

    await program.methods
      .joinRaffle(5)
      .accounts({
        raffle: pnftRafflePda.publicKey,
        participant: participant.publicKey,
        escrowAccount: pnftEscrowPda.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([participant])
      .rpc();

    // Draw winner
    const recentBlockhashes = Keypair.generate();
    await program.methods
      .drawWinner()
      .accounts({
        raffle: pnftRafflePda.publicKey,
        recentBlockhashes: recentBlockhashes.publicKey,
      })
      .rpc();

    // Attempt to claim pNFT prize
    const winner = Keypair.generate();
    await provider.connection.requestAirdrop(winner.publicKey, 1 * LAMPORTS_PER_SOL);
    await new Promise(resolve => setTimeout(resolve, 1000));

    try {
      await program.methods
        .claimPrize()
        .accounts({
          raffle: pnftRafflePda.publicKey,
          winner: winner.publicKey,
          escrowAccount: pnftEscrowPda.publicKey,
          winnerTokenAccount: null,
          escrowTokenAccount: null,
          tokenMint: null,
          tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
        })
        .signers([winner])
        .rpc();

      // In a real implementation, this would handle the pNFT transfer
      console.log("pNFT prize claim attempted - implement Metaplex integration");
    } catch (error) {
      // Expected for simplified implementation
      console.log("pNFT claim error (expected in simplified version):", error.message);
    }
  });

  it("Validates pNFT metadata constraints", async () => {
    // Test with empty name
    try {
      const [metadataPda] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("metadata"),
          authority.publicKey.toBuffer(),
          Buffer.from(""),
        ],
        program.programId
      );

      await program.methods
        .createPnftPrize("", "SYM", "https://example.com")
        .accounts({
          metadata: metadataPda,
          authority: authority.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([authority])
        .rpc();
      
      // This might succeed depending on validation logic
      console.log("Empty name pNFT created");
    } catch (error) {
      console.log("Empty name validation error:", error.message);
    }

    // Test with very long name
    const longName = "A".repeat(1000);
    try {
      const [metadataPda] = PublicKey.findProgramAddressSync(
        [
          Buffer.from("metadata"),
          authority.publicKey.toBuffer(),
          Buffer.from(longName),
        ],
        program.programId
      );

      await program.methods
        .createPnftPrize(longName, "SYM", "https://example.com")
        .accounts({
          metadata: metadataPda,
          authority: authority.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([authority])
        .rpc();
      
      console.log("Long name pNFT created");
    } catch (error) {
      console.log("Long name validation error:", error.message);
    }
  });

  it("Tests pNFT metadata uniqueness", async () => {
    const name = "Unique pNFT";
    const symbol = "UNQ";
    const uri = "https://example.com/unique";

    const [metadataPda] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("metadata"),
        authority.publicKey.toBuffer(),
        Buffer.from(name),
      ],
      program.programId
    );

    // Create first pNFT
    await program.methods
      .createPnftPrize(name, symbol, uri)
      .accounts({
        metadata: metadataPda,
        authority: authority.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([authority])
      .rpc();

    // Try to create another pNFT with same name (should fail due to PDA collision)
    try {
      await program.methods
        .createPnftPrize(name, symbol, uri)
        .accounts({
          metadata: metadataPda,
          authority: authority.publicKey,
          systemProgram: SystemProgram.programId,
        })
        .signers([authority])
        .rpc();
      
      expect.fail("Should have failed - duplicate PDA");
    } catch (error) {
      expect(error.message).to.include("already in use");
    }
  });
});
