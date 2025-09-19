use anchor_lang::prelude::*;

/// Main raffle account structure
#[account]
#[derive(InitSpace)]
pub struct Raffle {
    pub authority: Pubkey,
    pub ticket_price: u64,
    pub max_tickets: u32,
    pub tickets_sold: u32,
    pub end_time: i64,
    pub prize_type: PrizeType,
    pub winner: Option<u32>,
    pub claimed: bool,
    pub bump: u8,
}

/// pNFT metadata account structure
#[account]
#[derive(InitSpace)]
pub struct Metadata {
    pub name: String,
    pub symbol: String,
    pub uri: String,
    pub creator: Pubkey,
}

/// Prize type enumeration
#[derive(AnchorSerialize, AnchorDeserialize, Clone, PartialEq, Eq)]
pub enum PrizeType {
    Sol,
    Token,
    Pnft,
}

/// Event emitted when a raffle is created
#[event]
pub struct RaffleCreated {
    pub raffle: Pubkey,
    pub authority: Pubkey,
    pub ticket_price: u64,
    pub max_tickets: u32,
    pub end_time: i64,
}

/// Event emitted when someone joins a raffle
#[event]
pub struct RaffleJoined {
    pub raffle: Pubkey,
    pub participant: Pubkey,
    pub ticket_count: u32,
    pub total_cost: u64,
}

/// Event emitted when a winner is drawn
#[event]
pub struct WinnerDrawn {
    pub raffle: Pubkey,
    pub winner_index: u32,
}

/// Event emitted when a prize is claimed
#[event]
pub struct PrizeClaimed {
    pub raffle: Pubkey,
    pub winner: Pubkey,
}

/// Event emitted when a pNFT is created
#[event]
pub struct PnftCreated {
    pub metadata: Pubkey,
    pub name: String,
    pub symbol: String,
    pub uri: String,
}
