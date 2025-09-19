use anchor_lang::prelude::*;
use crate::accounts::JoinRaffle;
use crate::structs::*;
use crate::utils::*;

/// Joins a raffle by purchasing tickets
pub fn join_raffle(
    ctx: Context<JoinRaffle>,
    ticket_count: u32,
) -> Result<()> {
    let raffle = &mut ctx.accounts.raffle;
    
    // Validate join parameters
    validate_join_raffle(raffle, ticket_count)?;

    // Calculate total cost
    let total_cost = calculate_ticket_cost(raffle.ticket_price, ticket_count)?;

    // Transfer SOL from participant to escrow
    transfer_sol(
        &ctx.accounts.participant.to_account_info(),
        &ctx.accounts.escrow_account.to_account_info(),
        total_cost,
        &ctx.accounts.system_program.to_account_info(),
    )?;

    // Update raffle state
    raffle.tickets_sold += ticket_count;

    // Emit event
    emit!(RaffleJoined {
        raffle: raffle.key(),
        participant: ctx.accounts.participant.key(),
        ticket_count,
        total_cost,
    });

    Ok(())
}
