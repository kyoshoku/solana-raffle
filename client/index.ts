import * as anchor from "@coral-xyz/anchor";
import { Program, AnchorProvider, Wallet } from "@coral-xyz/anchor";
import { PublicKey, Keypair, SystemProgram, Connection, Transaction } from "@solana/web3.js";
import { SolanaRaffle } from "../target/types/solana_raffle";

export interface RaffleConfig {
  ticketPrice: number; // in SOL
  maxTickets: number;
  endTime: number; // Unix timestamp
  prizeType: 'sol' | 'token' | 'pnft';
}

export interface RaffleInfo {
  authority: PublicKey;
  ticketPrice: anchor.BN;
  maxTickets: number;
  ticketsSold: number;
  endTime: anchor.BN;
  prizeType: any;
  winner: number | null;
  claimed: boolean;
}

export class SolanaRaffleClient {
  private program: Program<SolanaRaffle>;
  private provider: AnchorProvider;

  constructor(
    connection: Connection,
    wallet: Wallet,
    programId?: PublicKey
  ) {
    this.provider = new AnchorProvider(connection, wallet, {});
    this.program = new Program(
      require("../target/idl/solana_raffle.json"),
      programId || new PublicKey("Fg6PaFpoGXkYsidMpWTK6W2BeZ7FEfcYkg476zPFsLnS"),
      this.provider
    );
  }

  /**
   * Creates a new raffle
   */
  async createRaffle(config: RaffleConfig): Promise<{ rafflePda: PublicKey; escrowPda: PublicKey; tx: string }> {
    const ticketPrice = new anchor.BN(config.ticketPrice * anchor.web3.LAMPORTS_PER_SOL);
    const endTime = new anchor.BN(config.endTime);
    
    const prizeType = this.getPrizeType(config.prizeType);

    const [rafflePda] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("raffle"),
        this.provider.wallet.publicKey.toBuffer(),
        ticketPrice.toArrayLike(Buffer, "le", 8),
        new anchor.BN(config.maxTickets).toArrayLike(Buffer, "le", 4),
      ],
      this.program.programId
    );

    const [escrowPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("escrow"), rafflePda.toBuffer()],
      this.program.programId
    );

    const tx = await this.program.methods
      .createRaffle(ticketPrice, config.maxTickets, endTime, prizeType)
      .accounts({
        raffle: rafflePda,
        authority: this.provider.wallet.publicKey,
        escrowAccount: escrowPda,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    return { rafflePda, escrowPda, tx };
  }

  /**
   * Joins a raffle by purchasing tickets
   */
  async joinRaffle(rafflePda: PublicKey, ticketCount: number): Promise<string> {
    const [escrowPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("escrow"), rafflePda.toBuffer()],
      this.program.programId
    );

    const tx = await this.program.methods
      .joinRaffle(ticketCount)
      .accounts({
        raffle: rafflePda,
        participant: this.provider.wallet.publicKey,
        escrowAccount: escrowPda,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    return tx;
  }

  /**
   * Draws the winner of a raffle
   */
  async drawWinner(rafflePda: PublicKey): Promise<string> {
    // In a real implementation, you'd use a proper randomness source
    const recentBlockhashes = Keypair.generate();

    const tx = await this.program.methods
      .drawWinner()
      .accounts({
        raffle: rafflePda,
        recentBlockhashes: recentBlockhashes.publicKey,
      })
      .rpc();

    return tx;
  }

  /**
   * Claims the prize by the winner
   */
  async claimPrize(
    rafflePda: PublicKey,
    tokenMint?: PublicKey,
    winnerTokenAccount?: PublicKey,
    escrowTokenAccount?: PublicKey
  ): Promise<string> {
    const [escrowPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("escrow"), rafflePda.toBuffer()],
      this.program.programId
    );

    const tx = await this.program.methods
      .claimPrize()
      .accounts({
        raffle: rafflePda,
        winner: this.provider.wallet.publicKey,
        escrowAccount: escrowPda,
        winnerTokenAccount: winnerTokenAccount || null,
        escrowTokenAccount: escrowTokenAccount || null,
        tokenMint: tokenMint || null,
        tokenProgram: anchor.utils.token.TOKEN_PROGRAM_ID,
      })
      .rpc();

    return tx;
  }

  /**
   * Creates a pNFT metadata
   */
  async createPnftPrize(name: string, symbol: string, uri: string): Promise<{ metadataPda: PublicKey; tx: string }> {
    const [metadataPda] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("metadata"),
        this.provider.wallet.publicKey.toBuffer(),
        Buffer.from(name),
      ],
      this.program.programId
    );

    const tx = await this.program.methods
      .createPnftPrize(name, symbol, uri)
      .accounts({
        metadata: metadataPda,
        authority: this.provider.wallet.publicKey,
        systemProgram: SystemProgram.programId,
      })
      .rpc();

    return { metadataPda, tx };
  }

  /**
   * Fetches raffle information
   */
  async getRaffleInfo(rafflePda: PublicKey): Promise<RaffleInfo> {
    const raffleAccount = await this.program.account.raffle.fetch(rafflePda);
    return raffleAccount as RaffleInfo;
  }

  /**
   * Fetches pNFT metadata
   */
  async getPnftMetadata(metadataPda: PublicKey): Promise<any> {
    const metadataAccount = await this.program.account.metadata.fetch(metadataPda);
    return metadataAccount;
  }

  /**
   * Gets the escrow balance for a raffle
   */
  async getEscrowBalance(rafflePda: PublicKey): Promise<number> {
    const [escrowPda] = PublicKey.findProgramAddressSync(
      [Buffer.from("escrow"), rafflePda.toBuffer()],
      this.program.programId
    );

    const balance = await this.provider.connection.getBalance(escrowPda);
    return balance;
  }

  /**
   * Checks if a raffle has ended
   */
  async isRaffleEnded(rafflePda: PublicKey): Promise<boolean> {
    const raffleInfo = await this.getRaffleInfo(rafflePda);
    const currentTime = Math.floor(Date.now() / 1000);
    return currentTime >= raffleInfo.endTime.toNumber();
  }

  /**
   * Gets remaining tickets for a raffle
   */
  async getRemainingTickets(rafflePda: PublicKey): Promise<number> {
    const raffleInfo = await this.getRaffleInfo(rafflePda);
    return raffleInfo.maxTickets - raffleInfo.ticketsSold;
  }

  /**
   * Calculates the total cost for purchasing tickets
   */
  calculateTicketCost(rafflePda: PublicKey, ticketCount: number): Promise<number> {
    return this.getRaffleInfo(rafflePda).then(raffleInfo => {
      return raffleInfo.ticketPrice.toNumber() * ticketCount;
    });
  }

  /**
   * Gets all raffles created by a specific authority
   */
  async getRafflesByAuthority(authority: PublicKey): Promise<PublicKey[]> {
    const raffles = await this.program.account.raffle.all([
      {
        memcmp: {
          offset: 8, // Skip discriminator
          bytes: authority.toBase58(),
        },
      },
    ]);

    return raffles.map(raffle => raffle.publicKey);
  }

  /**
   * Gets all pNFTs created by a specific authority
   */
  async getPnftsByAuthority(authority: PublicKey): Promise<PublicKey[]> {
    const pnfts = await this.program.account.metadata.all([
      {
        memcmp: {
          offset: 8 + 32, // Skip discriminator and creator field
          bytes: authority.toBase58(),
        },
      },
    ]);

    return pnfts.map(pnft => pnft.publicKey);
  }

  /**
   * Helper method to convert prize type string to program enum
   */
  private getPrizeType(prizeType: string): any {
    switch (prizeType) {
      case 'sol':
        return { sol: {} };
      case 'token':
        return { token: {} };
      case 'pnft':
        return { pnft: {} };
      default:
        throw new Error(`Invalid prize type: ${prizeType}`);
    }
  }

  /**
   * Helper method to get program ID
   */
  getProgramId(): PublicKey {
    return this.program.programId;
  }

  /**
   * Helper method to get provider
   */
  getProvider(): AnchorProvider {
    return this.provider;
  }
}

// Export utility functions
export const RaffleUtils = {
  /**
   * Derives raffle PDA
   */
  getRafflePda: (authority: PublicKey, ticketPrice: number, maxTickets: number, programId: PublicKey): PublicKey => {
    const [pda] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("raffle"),
        authority.toBuffer(),
        new anchor.BN(ticketPrice * anchor.web3.LAMPORTS_PER_SOL).toArrayLike(Buffer, "le", 8),
        new anchor.BN(maxTickets).toArrayLike(Buffer, "le", 4),
      ],
      programId
    );
    return pda;
  },

  /**
   * Derives escrow PDA
   */
  getEscrowPda: (rafflePda: PublicKey, programId: PublicKey): PublicKey => {
    const [pda] = PublicKey.findProgramAddressSync(
      [Buffer.from("escrow"), rafflePda.toBuffer()],
      programId
    );
    return pda;
  },

  /**
   * Derives metadata PDA
   */
  getMetadataPda: (authority: PublicKey, name: string, programId: PublicKey): PublicKey => {
    const [pda] = PublicKey.findProgramAddressSync(
      [
        Buffer.from("metadata"),
        authority.toBuffer(),
        Buffer.from(name),
      ],
      programId
    );
    return pda;
  },

  /**
   * Formats SOL amount for display
   */
  formatSol: (lamports: number): string => {
    return (lamports / anchor.web3.LAMPORTS_PER_SOL).toFixed(4);
  },

  /**
   * Converts SOL to lamports
   */
  solToLamports: (sol: number): number => {
    return sol * anchor.web3.LAMPORTS_PER_SOL;
  },

  /**
   * Converts lamports to SOL
   */
  lamportsToSol: (lamports: number): number => {
    return lamports / anchor.web3.LAMPORTS_PER_SOL;
  },
};
