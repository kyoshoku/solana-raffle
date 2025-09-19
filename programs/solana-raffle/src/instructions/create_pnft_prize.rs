use anchor_lang::prelude::*;
use crate::accounts::CreatePnftPrize;
use crate::structs::*;
use crate::utils::*;

/// Creates a pNFT for use as a prize
pub fn create_pnft_prize(
    ctx: Context<CreatePnftPrize>,
    name: String,
    symbol: String,
    uri: String,
) -> Result<()> {
    // Validate metadata
    validate_metadata(&name, &symbol, &uri)?;
    
    let metadata = &mut ctx.accounts.metadata;
    
    // Initialize metadata account
    metadata.name = name.clone();
    metadata.symbol = symbol.clone();
    metadata.uri = uri.clone();
    metadata.creator = ctx.accounts.authority.key();

    // Emit event
    emit!(PnftCreated {
        metadata: metadata.key(),
        name,
        symbol,
        uri,
    });

    Ok(())
}
