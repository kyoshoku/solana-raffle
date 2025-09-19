use anchor_lang::prelude::*;
use crate::accounts::CreateRaffle;
use crate::structs::*;
use crate::utils::*;

/// Creates a new raffle with specified parameters
pub fn create_raffle(
    ctx: Context<CreateRaffle>,
    ticket_price: u64,
    max_tickets: u32,
    end_time: i64,
    prize_type: PrizeType,
) -> Result<()> {
    let raffle = &mut ctx.accounts.raffle;
    
    // Validate parameters
    validate_raffle_params(ticket_price, max_tickets, end_time)?;

    // Initialize raffle
    raffle.authority = ctx.accounts.authority.key();
    raffle.ticket_price = ticket_price;
    raffle.max_tickets = max_tickets;
    raffle.end_time = end_time;
    raffle.prize_type = prize_type;
    raffle.tickets_sold = 0;
    raffle.winner = None;
    raffle.claimed = false;
    raffle.bump = ctx.bumps.raffle;

    // Emit event
    emit!(RaffleCreated {
        raffle: raffle.key(),
        authority: raffle.authority,
        ticket_price,
        max_tickets,
        end_time,
    });

    Ok(())
}
