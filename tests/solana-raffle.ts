import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { SolanaRaffle } from "../target/types/solana_raffle";
import { PublicKey, Keypair, SystemProgram, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { expect } from "chai";

describe("solana-raffle", () => {
  // Configure the client to use the local cluster.
  anchor.setProvider(anchor.AnchorProvider.env());

  const program = anchor.workspace.SolanaRaffle as Program<SolanaRaffle>;
  const provider = anchor.getProvider();

  // Test accounts
  let authority: Keypair;
  let participant1: Keypair;
  let participant2: Keypair;
  let winner: Keypair;
  let rafflePda: PublicKey;
  let escrowPda: PublicKey;

  const ticketPrice = new anchor.BN(0.1 * LAMPORTS_PER_SOL); // 0.1 SOL
  const maxTickets = 100;
  const endTime = new anchor.BN(Math.floor(Date.now() / 1000) + 3600); // 1 hour from now

  before(async () => {
    // Generate test keypairs
    authority = Keypair.generate();
    participant1 = Keypair.generate();
    participant2 = Keypair.generate();
    winner = Keypair.generate();

    // Airdrop SOL to test accounts
    await provider.connection.requestAirdrop(authority.publicKey, 10 * LAMPORTS_PER_SOL);
    await provider.connection.requestAirdrop(participant1.publicKey, 5 * LAMPORTS_PER_SOL);
    await provider.connection.requestAirdrop(participant2.publicKey, 5 * LAMPORTS_PER_SOL);
    await provider.connection.requestAirdrop(winner.publicKey, 2 * LAMPORTS_PER_SOL);

    // Wait for airdrops to confirm
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Derive PDAs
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

  it("Creates a raffle successfully", async () => {
    const tx = await program.methods
      .createRaffle(
        ticketPrice,
        maxTickets,
        endTime,
        { sol: {} }
      )
      .accounts({
        raffle: rafflePda,
        authority: authority.publicKey,
        escrowAccount: escrowPda,
        systemProgram: SystemProgram.programId,
      })
      .signers([authority])
      .rpc();

    console.log("Create raffle transaction signature:", tx);

    // Verify raffle was created
    const raffleAccount = await program.account.raffle.fetch(rafflePda);
    expect(raffleAccount.authority.toString()).to.equal(authority.publicKey.toString());
    expect(raffleAccount.ticketPrice.toString()).to.equal(ticketPrice.toString());
    expect(raffleAccount.maxTickets).to.equal(maxTickets);
    expect(raffleAccount.ticketsSold).to.equal(0);
    expect(raffleAccount.prizeType).to.deep.equal({ sol: {} });
    expect(raffleAccount.claimed).to.be.false;
  });

  it("Fails to create raffle with invalid parameters", async () => {
    const invalidEndTime = new anchor.BN(Math.floor(Date.now() / 1000) - 3600); // Past time

    try {
      await program.methods
        .createRaffle(
          ticketPrice,
          maxTickets,
          invalidEndTime,
          { sol: {} }
        )
        .accounts({
          raffle: rafflePda,
          authority: authority.publicKey,
          escrowAccount: escrowPda,
          systemProgram: SystemProgram.programId,
        })
        .signers([authority])
        .rpc();
      
      expect.fail("Should have failed with invalid end time");
    } catch (error) {
      expect(error.message).to.include("InvalidEndTime");
    }
  });

  it("Allows participants to join the raffle", async () => {
    const ticketCount = 5;
    const totalCost = ticketPrice.mul(new anchor.BN(ticketCount));

    const participant1BalanceBefore = await provider.connection.getBalance(participant1.publicKey);
    const escrowBalanceBefore = await provider.connection.getBalance(escrowPda);

    const tx = await program.methods
      .joinRaffle(ticketCount)
      .accounts({
        raffle: rafflePda,
        participant: participant1.publicKey,
        escrowAccount: escrowPda,
        systemProgram: SystemProgram.programId,
      })
      .signers([participant1])
      .rpc();

    console.log("Join raffle transaction signature:", tx);

    // Verify balances changed correctly
    const participant1BalanceAfter = await provider.connection.getBalance(participant1.publicKey);
    const escrowBalanceAfter = await provider.connection.getBalance(escrowPda);

    expect(participant1BalanceAfter).to.be.lessThan(participant1BalanceBefore);
    expect(escrowBalanceAfter).to.be.greaterThan(escrowBalanceBefore);

    // Verify raffle state updated
    const raffleAccount = await program.account.raffle.fetch(rafflePda);
    expect(raffleAccount.ticketsSold).to.equal(ticketCount);
  });

  it("Allows multiple participants to join", async () => {
    const ticketCount = 3;
    const totalCost = ticketPrice.mul(new anchor.BN(ticketCount));

    const tx = await program.methods
      .joinRaffle(ticketCount)
      .accounts({
        raffle: rafflePda,
        participant: participant2.publicKey,
        escrowAccount: escrowPda,
        systemProgram: SystemProgram.programId,
      })
      .signers([participant2])
      .rpc();

    console.log("Second participant join transaction signature:", tx);

    // Verify raffle state updated
    const raffleAccount = await program.account.raffle.fetch(rafflePda);
    expect(raffleAccount.ticketsSold).to.equal(8); // 5 + 3
  });

  it("Fails to join raffle with too many tickets", async () => {
    const ticketCount = 100; // More than remaining tickets

    try {
      await program.methods
        .joinRaffle(ticketCount)
        .accounts({
          raffle: rafflePda,
          participant: participant1.publicKey,
          escrowAccount: escrowPda,
          systemProgram: SystemProgram.programId,
        })
        .signers([participant1])
        .rpc();
      
      expect.fail("Should have failed with too many tickets");
    } catch (error) {
      expect(error.message).to.include("ExceedsMaxTickets");
    }
  });

  it("Fails to draw winner before raffle ends", async () => {
    // Create a mock recent blockhashes account
    const recentBlockhashes = Keypair.generate();

    try {
      await program.methods
        .drawWinner()
        .accounts({
          raffle: rafflePda,
          recentBlockhashes: recentBlockhashes.publicKey,
        })
        .rpc();
      
      expect.fail("Should have failed - raffle not ended");
    } catch (error) {
      expect(error.message).to.include("RaffleNotEnded");
    }
  });

  it("Draws winner after raffle ends", async () => {
    // Wait for raffle to end (in a real test, you'd advance the clock)
    // For this test, we'll create a new raffle with past end time
    const pastEndTime = new anchor.BN(Math.floor(Date.now() / 1000) - 1);
    
    const newRafflePda = Keypair.generate();
    const newEscrowPda = Keypair.generate();

    // Create a new raffle that has already ended
    await program.methods
      .createRaffle(
        ticketPrice,
        maxTickets,
        pastEndTime,
        { sol: {} }
      )
      .accounts({
        raffle: newRafflePda.publicKey,
        authority: authority.publicKey,
        escrowAccount: newEscrowPda.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([authority, newRafflePda, newEscrowPda])
      .rpc();

    // Add some tickets to the raffle
    await program.methods
      .joinRaffle(10)
      .accounts({
        raffle: newRafflePda.publicKey,
        participant: participant1.publicKey,
        escrowAccount: newEscrowPda.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([participant1])
      .rpc();

    // Create a mock recent blockhashes account
    const recentBlockhashes = Keypair.generate();

    const tx = await program.methods
      .drawWinner()
      .accounts({
        raffle: newRafflePda.publicKey,
        recentBlockhashes: recentBlockhashes.publicKey,
      })
      .rpc();

    console.log("Draw winner transaction signature:", tx);

    // Verify winner was drawn
    const raffleAccount = await program.account.raffle.fetch(newRafflePda.publicKey);
    expect(raffleAccount.winner).to.not.be.null;
    expect(raffleAccount.winner).to.be.a('number');
  });

  it("Fails to claim prize without winner", async () => {
    try {
      await program.methods
        .claimPrize()
        .accounts({
          raffle: rafflePda,
          winner: winner.publicKey,
          escrowAccount: escrowPda,
          winnerTokenAccount: null,
          escrowTokenAccount: null,
          tokenMint: null,
          tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
        })
        .signers([winner])
        .rpc();
      
      expect.fail("Should have failed - no winner");
    } catch (error) {
      expect(error.message).to.include("NoWinner");
    }
  });

  it("Creates pNFT metadata successfully", async () => {
    const name = "Test pNFT";
    const symbol = "TEST";
    const uri = "https://example.com/metadata.json";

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

    console.log("Create pNFT transaction signature:", tx);

    // Verify metadata was created
    const metadataAccount = await program.account.metadata.fetch(metadataPda);
    expect(metadataAccount.name).to.equal(name);
    expect(metadataAccount.symbol).to.equal(symbol);
    expect(metadataAccount.uri).to.equal(uri);
    expect(metadataAccount.creator.toString()).to.equal(authority.publicKey.toString());
  });

  it("Tests raffle with token prize", async () => {
    // This test would require setting up a token mint and associated token accounts
    // For brevity, we'll just test the raffle creation with token prize type
    const tokenRafflePda = Keypair.generate();
    const tokenEscrowPda = Keypair.generate();

    const tx = await program.methods
      .createRaffle(
        ticketPrice,
        maxTickets,
        endTime,
        { token: {} }
      )
      .accounts({
        raffle: tokenRafflePda.publicKey,
        authority: authority.publicKey,
        escrowAccount: tokenEscrowPda.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .signers([authority, tokenRafflePda, tokenEscrowPda])
      .rpc();

    console.log("Token raffle creation transaction signature:", tx);

    // Verify raffle was created with token prize type
    const raffleAccount = await program.account.raffle.fetch(tokenRafflePda.publicKey);
    expect(raffleAccount.prizeType).to.deep.equal({ token: {} });
  });

  it("Tests raffle with pNFT prize", async () => {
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

    console.log("pNFT raffle creation transaction signature:", tx);

    // Verify raffle was created with pNFT prize type
    const raffleAccount = await program.account.raffle.fetch(pnftRafflePda.publicKey);
    expect(raffleAccount.prizeType).to.deep.equal({ pnft: {} });
  });
});
