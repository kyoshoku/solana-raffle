use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer};
use crate::accounts::ClaimPrize;
use crate::structs::*;
use crate::utils::*;
use crate::errors::RaffleError;

/// Claims the prize by the winner
pub fn claim_prize(ctx: Context<ClaimPrize>) -> Result<()> {
    let raffle = &mut ctx.accounts.raffle;
    
    // Validate claim parameters
    validate_claim_prize(raffle)?;

    // Handle different prize types
    match raffle.prize_type {
        PrizeType::Sol => {
            claim_sol_prize(ctx)?;
        }
        PrizeType::Token => {
            claim_token_prize(ctx)?;
        }
        PrizeType::Pnft => {
            claim_pnft_prize(ctx)?;
        }
    }

    // Mark as claimed
    raffle.claimed = true;

    // Emit event
    emit!(PrizeClaimed {
        raffle: raffle.key(),
        winner: ctx.accounts.winner.key(),
    });

    Ok(())
}

/// Claims SOL prize
fn claim_sol_prize(ctx: Context<ClaimPrize>) -> Result<()> {
    let escrow_balance = ctx.accounts.escrow_account.lamports();
    
    // Transfer SOL from escrow to winner
    **ctx.accounts.escrow_account.lamports.borrow_mut() -= escrow_balance;
    **ctx.accounts.winner.lamports.borrow_mut() += escrow_balance;
    
    Ok(())
}

/// Claims token prize
fn claim_token_prize(ctx: Context<ClaimPrize>) -> Result<()> {
    let escrow_token_account = ctx.accounts.escrow_token_account.as_ref()
        .ok_or(RaffleError::AccountNotInitialized)?;
    let winner_token_account = ctx.accounts.winner_token_account.as_ref()
        .ok_or(RaffleError::AccountNotInitialized)?;
    
    let amount = escrow_token_account.amount;
    
    // Transfer tokens from escrow to winner
    transfer_tokens(
        &escrow_token_account.to_account_info(),
        &winner_token_account.to_account_info(),
        &ctx.accounts.escrow_account.to_account_info(),
        amount,
        &ctx.accounts.token_program.to_account_info(),
        &[&[b"escrow", &[ctx.bumps.escrow_account]]],
    )?;
    
    Ok(())
}

/// Claims pNFT prize (simplified implementation)
fn claim_pnft_prize(_ctx: Context<ClaimPrize>) -> Result<()> {
    // In a real implementation, you'd use the Metaplex Token Metadata program
    // to transfer the pNFT from escrow to the winner
    msg!("pNFT prize claimed - implement Metaplex integration");
    Ok(())
}
