use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};
use crate::structs::*;
use crate::errors::RaffleError;

/// Utility functions for the raffle program

/// Validates raffle parameters
pub fn validate_raffle_params(
    ticket_price: u64,
    max_tickets: u32,
    end_time: i64,
) -> Result<()> {
    let clock = Clock::get()?;
    
    require!(end_time > clock.unix_timestamp, RaffleError::InvalidEndTime);
    require!(ticket_price > 0, RaffleError::InvalidTicketPrice);
    require!(max_tickets > 0, RaffleError::InvalidMaxTickets);
    
    Ok(())
}

/// Validates join raffle parameters
pub fn validate_join_raffle(
    raffle: &Raffle,
    ticket_count: u32,
) -> Result<()> {
    let clock = Clock::get()?;
    
    require!(clock.unix_timestamp < raffle.end_time, RaffleError::RaffleEnded);
    require!(raffle.winner.is_none(), RaffleError::RaffleAlreadyDrawn);
    require!(ticket_count > 0, RaffleError::InvalidTicketCount);
    require!(
        raffle.tickets_sold + ticket_count <= raffle.max_tickets,
        RaffleError::ExceedsMaxTickets
    );
    
    Ok(())
}

/// Validates draw winner parameters
pub fn validate_draw_winner(raffle: &Raffle) -> Result<()> {
    let clock = Clock::get()?;
    
    require!(clock.unix_timestamp >= raffle.end_time, RaffleError::RaffleNotEnded);
    require!(raffle.winner.is_none(), RaffleError::RaffleAlreadyDrawn);
    require!(raffle.tickets_sold > 0, RaffleError::NoTicketsSold);
    
    Ok(())
}

/// Validates claim prize parameters
pub fn validate_claim_prize(raffle: &Raffle) -> Result<()> {
    require!(raffle.winner.is_some(), RaffleError::NoWinner);
    require!(!raffle.claimed, RaffleError::AlreadyClaimed);
    
    Ok(())
}

/// Calculates total cost for tickets
pub fn calculate_ticket_cost(ticket_price: u64, ticket_count: u32) -> Result<u64> {
    ticket_price
        .checked_mul(ticket_count as u64)
        .ok_or(RaffleError::MathOverflow)
}

/// Generates random winner index
pub fn generate_winner_index(recent_blockhash: u64, tickets_sold: u32) -> u32 {
    (recent_blockhash % tickets_sold as u64) as u32
}

/// Transfers SOL from one account to another
pub fn transfer_sol(
    from: &AccountInfo,
    to: &AccountInfo,
    amount: u64,
    system_program: &AccountInfo,
) -> Result<()> {
    let cpi_context = CpiContext::new(
        system_program.to_account_info(),
        anchor_lang::system_program::Transfer {
            from: from.to_account_info(),
            to: to.to_account_info(),
        },
    );
    anchor_lang::system_program::transfer(cpi_context, amount)?;
    Ok(())
}

/// Transfers tokens using CPI
pub fn transfer_tokens(
    from: &AccountInfo,
    to: &AccountInfo,
    authority: &AccountInfo,
    amount: u64,
    token_program: &AccountInfo,
    signer_seeds: &[&[&[u8]]],
) -> Result<()> {
    let transfer_instruction = Transfer {
        from: from.to_account_info(),
        to: to.to_account_info(),
        authority: authority.to_account_info(),
    };
    
    let cpi_ctx = CpiContext::new_with_signer(
        token_program.to_account_info(),
        transfer_instruction,
        signer_seeds,
    );
    
    token::transfer(cpi_ctx, amount)?;
    Ok(())
}

/// Validates metadata parameters
pub fn validate_metadata(name: &str, symbol: &str, uri: &str) -> Result<()> {
    require!(!name.is_empty(), RaffleError::InvalidMetadata);
    require!(!symbol.is_empty(), RaffleError::InvalidMetadata);
    require!(!uri.is_empty(), RaffleError::InvalidMetadata);
    require!(name.len() <= 32, RaffleError::InvalidMetadata);
    require!(symbol.len() <= 10, RaffleError::InvalidMetadata);
    require!(uri.len() <= 200, RaffleError::InvalidMetadata);
    
    Ok(())
}

/// Derives raffle PDA
pub fn get_raffle_pda(
    authority: &Pubkey,
    ticket_price: u64,
    max_tickets: u32,
    program_id: &Pubkey,
) -> (Pubkey, u8) {
    Pubkey::find_program_address(
        &[
            b"raffle",
            authority.as_ref(),
            &ticket_price.to_le_bytes(),
            &max_tickets.to_le_bytes(),
        ],
        program_id,
    )
}

/// Derives escrow PDA
pub fn get_escrow_pda(raffle: &Pubkey, program_id: &Pubkey) -> (Pubkey, u8) {
    Pubkey::find_program_address(&[b"escrow", raffle.as_ref()], program_id)
}

/// Derives metadata PDA
pub fn get_metadata_pda(
    authority: &Pubkey,
    name: &str,
    program_id: &Pubkey,
) -> (Pubkey, u8) {
    Pubkey::find_program_address(
        &[b"metadata", authority.as_ref(), name.as_bytes()],
        program_id,
    )
}

/// Checks if raffle has ended
pub fn is_raffle_ended(raffle: &Raffle) -> Result<bool> {
    let clock = Clock::get()?;
    Ok(clock.unix_timestamp >= raffle.end_time)
}

/// Gets remaining tickets
pub fn get_remaining_tickets(raffle: &Raffle) -> u32 {
    raffle.max_tickets - raffle.tickets_sold
}

/// Checks if raffle is full
pub fn is_raffle_full(raffle: &Raffle) -> bool {
    raffle.tickets_sold >= raffle.max_tickets
}
