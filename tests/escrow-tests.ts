import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import { SolanaRaffle } from "../target/types/solana_raffle";
import { PublicKey, Keypair, SystemProgram, LAMPORTS_PER_SOL } from "@solana/web3.js";
import { expect } from "chai";

describe("Escrow Tests", () => {
  anchor.setProvider(anchor.AnchorProvider.env());

  const program = anchor.workspace.SolanaRaffle as Program<SolanaRaffle>;
  const provider = anchor.getProvider();

  let authority: Keypair;
  let participant: Keypair;
  let rafflePda: PublicKey;
  let escrowPda: PublicKey;

  const ticketPrice = new anchor.BN(0.1 * LAMPORTS_PER_SOL);
  const maxTickets = 50;
  const endTime = new anchor.BN(Math.floor(Date.now() / 1000) + 1800); // 30 minutes

  before(async () => {
    authority = Keypair.generate();
    participant = Keypair.generate();

    await provider.connection.requestAirdrop(authority.publicKey, 10 * LAMPORTS_PER_SOL);
    await provider.connection.requestAirdrop(participant.publicKey, 5 * LAMPORTS_PER_SOL);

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

  it("Escrow account is created with correct seeds", async () => {
    await program.methods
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

    // Verify escrow account exists and has correct owner
    const escrowAccountInfo = await provider.connection.getAccountInfo(escrowPda);
    expect(escrowAccountInfo).to.not.be.null;
    expect(escrowAccountInfo!.owner.toString()).to.equal(program.programId.toString());
  });

  it("Funds are correctly held in escrow", async () => {
    const ticketCount = 10;
    const expectedAmount = ticketPrice.mul(new anchor.BN(ticketCount));

    const escrowBalanceBefore = await provider.connection.getBalance(escrowPda);

    await program.methods
      .joinRaffle(ticketCount)
      .accounts({
        raffle: rafflePda,
        participant: participant.publicKey,
        escrowAccount: escrowPda,
        systemProgram: SystemProgram.programId,
      })
      .signers([participant])
      .rpc();

    const escrowBalanceAfter = await provider.connection.getBalance(escrowPda);
    const balanceIncrease = escrowBalanceAfter - escrowBalanceBefore;

    expect(balanceIncrease).to.equal(expectedAmount.toNumber());
  });

  it("Multiple participants can contribute to escrow", async () => {
    const participant2 = Keypair.generate();
    await provider.connection.requestAirdrop(participant2.publicKey, 2 * LAMPORTS_PER_SOL);
    await new Promise(resolve => setTimeout(resolve, 1000));

    const ticketCount = 5;
    const expectedAmount = ticketPrice.mul(new anchor.BN(ticketCount));

    const escrowBalanceBefore = await provider.connection.getBalance(escrowPda);

    await program.methods
      .joinRaffle(ticketCount)
      .accounts({
        raffle: rafflePda,
        participant: participant2.publicKey,
        escrowAccount: escrowPda,
        systemProgram: SystemProgram.programId,
      })
      .signers([participant2])
      .rpc();

    const escrowBalanceAfter = await provider.connection.getBalance(escrowPda);
    const balanceIncrease = escrowBalanceAfter - escrowBalanceBefore;

    expect(balanceIncrease).to.equal(expectedAmount.toNumber());
  });

  it("Escrow prevents unauthorized access", async () => {
    const unauthorizedUser = Keypair.generate();
    await provider.connection.requestAirdrop(unauthorizedUser.publicKey, 1 * LAMPORTS_PER_SOL);
    await new Promise(resolve => setTimeout(resolve, 1000));

    try {
      // Try to transfer from escrow without proper authority
      const transferInstruction = SystemProgram.transfer({
        fromPubkey: escrowPda,
        toPubkey: unauthorizedUser.publicKey,
        lamports: 1000000, // 0.001 SOL
      });

      const transaction = new anchor.web3.Transaction().add(transferInstruction);
      await provider.sendAndConfirm(transaction, [unauthorizedUser]);
      
      expect.fail("Should have failed - unauthorized access");
    } catch (error) {
      // Expected to fail since escrow account is owned by the program
      expect(error.message).to.include("invalid account owner");
    }
  });

  it("Escrow maintains correct balance across multiple transactions", async () => {
    const participant3 = Keypair.generate();
    await provider.connection.requestAirdrop(participant3.publicKey, 3 * LAMPORTS_PER_SOL);
    await new Promise(resolve => setTimeout(resolve, 1000));

    const initialBalance = await provider.connection.getBalance(escrowPda);
    const totalTickets = 20;
    const expectedTotal = ticketPrice.mul(new anchor.BN(totalTickets));

    // Split into multiple transactions
    await program.methods
      .joinRaffle(10)
      .accounts({
        raffle: rafflePda,
        participant: participant3.publicKey,
        escrowAccount: escrowPda,
        systemProgram: SystemProgram.programId,
      })
      .signers([participant3])
      .rpc();

    await program.methods
      .joinRaffle(10)
      .accounts({
        raffle: rafflePda,
        participant: participant3.publicKey,
        escrowAccount: escrowPda,
        systemProgram: SystemProgram.programId,
      })
      .signers([participant3])
      .rpc();

    const finalBalance = await provider.connection.getBalance(escrowPda);
    const totalIncrease = finalBalance - initialBalance;

    expect(totalIncrease).to.equal(expectedTotal.toNumber());
  });
});
