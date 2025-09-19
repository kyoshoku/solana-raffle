use anchor_lang::prelude::*;
use anchor_spl::token::{Token, TokenAccount};
use anchor_spl::associated_token::AssociatedToken;
use crate::structs::*;

/// Accounts for creating a new raffle
#[derive(Accounts)]
#[instruction(ticket_price: u64, max_tickets: u32, end_time: i64, prize_type: PrizeType)]
pub struct CreateRaffle<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + Raffle::INIT_SPACE,
        seeds = [b"raffle", authority.key().as_ref(), &ticket_price.to_le_bytes(), &max_tickets.to_le_bytes()],
        bump
    )]
    pub raffle: Account<'info, Raffle>,
    
    #[account(mut)]
    pub authority: Signer<'info>,
    
    /// CHECK: This account is used for escrow purposes
    #[account(
        init,
        payer = authority,
        space = 8,
        seeds = [b"escrow", raffle.key().as_ref()],
        bump
    )]
    pub escrow_account: UncheckedAccount<'info>,
    
    pub system_program: Program<'info, System>,
}

/// Accounts for joining a raffle
#[derive(Accounts)]
#[instruction(ticket_count: u32)]
pub struct JoinRaffle<'info> {
    #[account(mut)]
    pub raffle: Account<'info, Raffle>,
    
    #[account(mut)]
    pub participant: Signer<'info>,
    
    /// CHECK: Escrow account for holding funds
    #[account(
        mut,
        seeds = [b"escrow", raffle.key().as_ref()],
        bump = raffle.bump
    )]
    pub escrow_account: UncheckedAccount<'info>,
    
    pub system_program: Program<'info, System>,
}

/// Accounts for drawing a winner
#[derive(Accounts)]
pub struct DrawWinner<'info> {
    #[account(mut)]
    pub raffle: Account<'info, Raffle>,
    
    /// CHECK: Recent blockhashes for randomness
    pub recent_blockhashes: UncheckedAccount<'info>,
}

/// Accounts for claiming a prize
#[derive(Accounts)]
pub struct ClaimPrize<'info> {
    #[account(mut)]
    pub raffle: Account<'info, Raffle>,
    
    #[account(mut)]
    pub winner: Signer<'info>,
    
    /// CHECK: Escrow account
    #[account(
        mut,
        seeds = [b"escrow", raffle.key().as_ref()],
        bump = raffle.bump
    )]
    pub escrow_account: UncheckedAccount<'info>,
    
    #[account(
        mut,
        associated_token::mint = token_mint,
        associated_token::authority = winner
    )]
    pub winner_token_account: Option<Account<'info, TokenAccount>>,
    
    #[account(
        mut,
        associated_token::mint = token_mint,
        associated_token::authority = escrow_account
    )]
    pub escrow_token_account: Option<Account<'info, TokenAccount>>,
    
    /// CHECK: Token mint (optional for SOL prizes)
    pub token_mint: Option<UncheckedAccount<'info>>,
    
    pub token_program: Program<'info, Token>,
}

/// Accounts for creating a pNFT prize
#[derive(Accounts)]
#[instruction(name: String, symbol: String, uri: String)]
pub struct CreatePnftPrize<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + Metadata::INIT_SPACE,
        seeds = [b"metadata", authority.key().as_ref(), name.as_bytes()],
        bump
    )]
    pub metadata: Account<'info, Metadata>,
    
    #[account(mut)]
    pub authority: Signer<'info>,
    
    pub system_program: Program<'info, System>,
}
