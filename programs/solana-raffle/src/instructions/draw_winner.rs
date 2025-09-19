use anchor_lang::prelude::*;
use crate::accounts::DrawWinner;
use crate::structs::*;
use crate::utils::*;

/// Draws the winner of the raffle
pub fn draw_winner(ctx: Context<DrawWinner>) -> Result<()> {
    let raffle = &mut ctx.accounts.raffle;
    
    // Validate draw parameters
    validate_draw_winner(raffle)?;

    // Generate random winner using recent blockhash
    let recent_blockhash = ctx.accounts.recent_blockhashes.lamports();
    let winner_index = generate_winner_index(recent_blockhash, raffle.tickets_sold);

    // Set winner
    raffle.winner = Some(winner_index);

    // Emit event
    emit!(WinnerDrawn {
        raffle: raffle.key(),
        winner_index,
    });

    Ok(())
}
