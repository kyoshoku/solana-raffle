use anchor_lang::prelude::*;

#[error_code]
pub enum RaffleError {
    #[msg("Invalid end time")]
    InvalidEndTime,
    #[msg("Invalid ticket price")]
    InvalidTicketPrice,
    #[msg("Invalid max tickets")]
    InvalidMaxTickets,
    #[msg("Invalid ticket count")]
    InvalidTicketCount,
    #[msg("Raffle has ended")]
    RaffleEnded,
    #[msg("Raffle already drawn")]
    RaffleAlreadyDrawn,
    #[msg("Raffle not ended yet")]
    RaffleNotEnded,
    #[msg("No tickets sold")]
    NoTicketsSold,
    #[msg("Exceeds max tickets")]
    ExceedsMaxTickets,
    #[msg("No winner")]
    NoWinner,
    #[msg("Already claimed")]
    AlreadyClaimed,
    #[msg("Math overflow")]
    MathOverflow,
    #[msg("Invalid prize type")]
    InvalidPrizeType,
    #[msg("Insufficient funds")]
    InsufficientFunds,
    #[msg("Unauthorized access")]
    UnauthorizedAccess,
    #[msg("Invalid metadata")]
    InvalidMetadata,
    #[msg("Token transfer failed")]
    TokenTransferFailed,
    #[msg("Account not initialized")]
    AccountNotInitialized,
    #[msg("Invalid account owner")]
    InvalidAccountOwner,
    #[msg("Invalid bump seed")]
    InvalidBumpSeed,
    #[msg("Raffle not found")]
    RaffleNotFound,
    #[msg("Metadata not found")]
    MetadataNotFound,
}
