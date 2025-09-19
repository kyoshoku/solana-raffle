use anchor_lang::prelude::*;

// Module declarations
pub mod errors;
pub mod structs;
pub mod accounts;
pub mod utils;
pub mod instructions;

// Re-export commonly used items
pub use errors::*;
pub use structs::*;
pub use accounts::*;
pub use instructions::*;

declare_id!("HL55xvCTatQHRz1xEqvaok3495JNjyXLXJ1L2uG2Ggwk");

#[program]
pub mod solana_raffle {
    use super::*;

    /// Creates a new raffle with specified parameters
    pub fn create_raffle(
        ctx: Context<CreateRaffle>,
        ticket_price: u64,
        max_tickets: u32,
        end_time: i64,
        prize_type: PrizeType,
    ) -> Result<()> {
        instructions::create_raffle(ctx, ticket_price, max_tickets, end_time, prize_type)
    }

    /// Joins a raffle by purchasing tickets
    pub fn join_raffle(
        ctx: Context<JoinRaffle>,
        ticket_count: u32,
    ) -> Result<()> {
        instructions::join_raffle(ctx, ticket_count)
    }

    /// Draws the winner of the raffle
    pub fn draw_winner(ctx: Context<DrawWinner>) -> Result<()> {
        instructions::draw_winner(ctx)
    }

    /// Claims the prize by the winner
    pub fn claim_prize(ctx: Context<ClaimPrize>) -> Result<()> {
        instructions::claim_prize(ctx)
    }

    /// Creates a pNFT for use as a prize
    pub fn create_pnft_prize(
        ctx: Context<CreatePnftPrize>,
        name: String,
        symbol: String,
        uri: String,
    ) -> Result<()> {
        instructions::create_pnft_prize(ctx, name, symbol, uri)
    }
}

