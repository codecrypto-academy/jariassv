use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, Transfer};

declare_id!("G69TJb2gXuKdQs3z1D1WyHcrQKQfRANWxujDCemqx18D");

#[program]
pub mod swap {
    use super::*;

    pub fn initialize_market(
        ctx: Context<InitializeMarket>,
        price: u64,
        fee_rate: u16,
        decimals_a: u8,
        decimals_b: u8,
        bump: u8,
    ) -> Result<()> {
        require!(price > 0, SwapError::InvalidPrice);
        require!(fee_rate <= 1000, SwapError::InvalidFeeRate);
        require!(decimals_a <= 18 && decimals_b <= 18, SwapError::InvalidDecimals);
        require!(
            ctx.accounts.token_mint_a.key() != ctx.accounts.token_mint_b.key(),
            SwapError::SameTokenMints
        );

        let market = &mut ctx.accounts.market;
        market.authority = ctx.accounts.authority.key();
        market.token_mint_a = ctx.accounts.token_mint_a.key();
        market.token_mint_b = ctx.accounts.token_mint_b.key();
        market.price = price;
        market.fee_rate = fee_rate;
        market.decimals_a = decimals_a;
        market.decimals_b = decimals_b;
        market.bump = bump;
        market.is_paused = false;
        market.total_swaps = 0;
        market.total_volume_a = 0;
        market.total_volume_b = 0;

        emit!(MarketInitialized {
            market: market.key(),
            token_mint_a: market.token_mint_a,
            token_mint_b: market.token_mint_b,
            price,
            fee_rate,
        });

        Ok(())
    }

    pub fn set_price(ctx: Context<SetPrice>, price: u64) -> Result<()> {
        require!(price > 0, SwapError::InvalidPrice);

        let market = &mut ctx.accounts.market;
        market.price = price;

        emit!(PriceUpdated {
            market: market.key(),
            new_price: price,
        });

        Ok(())
    }

    pub fn set_fee_rate(ctx: Context<SetFeeRate>, fee_rate: u16) -> Result<()> {
        require!(fee_rate <= 1000, SwapError::InvalidFeeRate);

        let market = &mut ctx.accounts.market;
        market.fee_rate = fee_rate;

        emit!(FeeRateUpdated {
            market: market.key(),
            new_fee_rate: fee_rate,
        });

        Ok(())
    }

    pub fn set_paused(ctx: Context<SetPaused>, paused: bool) -> Result<()> {
        let market = &mut ctx.accounts.market;
        market.is_paused = paused;

        emit!(MarketPaused {
            market: market.key(),
            paused,
        });

        Ok(())
    }

    pub fn add_liquidity(
        ctx: Context<AddLiquidity>,
        amount_a: u64,
        amount_b: u64,
    ) -> Result<()> {
        require!(!ctx.accounts.market.is_paused, SwapError::MarketPaused);
        require!(amount_a > 0 || amount_b > 0, SwapError::ZeroAmount);

        let market = &ctx.accounts.market;

        if amount_a > 0 {
            let cpi_accounts = Transfer {
                from: ctx.accounts.authority_token_a.to_account_info(),
                to: ctx.accounts.vault_a.to_account_info(),
                authority: ctx.accounts.authority.to_account_info(),
            };
            let cpi_program = ctx.accounts.token_program.to_account_info();
            token::transfer(CpiContext::new(cpi_program, cpi_accounts), amount_a)?;
        }

        if amount_b > 0 {
            let cpi_accounts = Transfer {
                from: ctx.accounts.authority_token_b.to_account_info(),
                to: ctx.accounts.vault_b.to_account_info(),
                authority: ctx.accounts.authority.to_account_info(),
            };
            let cpi_program = ctx.accounts.token_program.to_account_info();
            token::transfer(CpiContext::new(cpi_program, cpi_accounts), amount_b)?;
        }

        emit!(LiquidityAdded {
            market: market.key(),
            amount_a,
            amount_b,
        });

        Ok(())
    }

    pub fn remove_liquidity(
        ctx: Context<RemoveLiquidity>,
        amount_a: u64,
        amount_b: u64,
    ) -> Result<()> {
        require!(!ctx.accounts.market.is_paused, SwapError::MarketPaused);
        require!(amount_a > 0 || amount_b > 0, SwapError::ZeroAmount);

        let market = &ctx.accounts.market;
        let signer_seeds: &[&[&[u8]]] = &[&[
            b"market",
            market.token_mint_a.as_ref(),
            market.token_mint_b.as_ref(),
            &[market.bump],
        ]];

        if amount_a > 0 {
            let cpi_accounts = Transfer {
                from: ctx.accounts.vault_a.to_account_info(),
                to: ctx.accounts.authority_token_a.to_account_info(),
                authority: market.to_account_info(),
            };
            let cpi_program = ctx.accounts.token_program.to_account_info();
            token::transfer(
                CpiContext::new_with_signer(cpi_program, cpi_accounts, signer_seeds),
                amount_a,
            )?;
        }

        if amount_b > 0 {
            let cpi_accounts = Transfer {
                from: ctx.accounts.vault_b.to_account_info(),
                to: ctx.accounts.authority_token_b.to_account_info(),
                authority: market.to_account_info(),
            };
            let cpi_program = ctx.accounts.token_program.to_account_info();
            token::transfer(
                CpiContext::new_with_signer(cpi_program, cpi_accounts, signer_seeds),
                amount_b,
            )?;
        }

        emit!(LiquidityRemoved {
            market: market.key(),
            amount_a,
            amount_b,
        });

        Ok(())
    }

    pub fn swap(
        ctx: Context<Swap>,
        amount_in: u64,
        minimum_amount_out: u64,
        a_to_b: bool,
    ) -> Result<()> {
        require!(!ctx.accounts.market.is_paused, SwapError::MarketPaused);
        require!(amount_in > 0, SwapError::ZeroAmount);
        require!(ctx.accounts.market.price > 0, SwapError::PriceNotSet);

        let market = &mut ctx.accounts.market;

        let amount_out = calculate_swap_output(
            amount_in,
            market.price,
            market.fee_rate,
            market.decimals_a,
            market.decimals_b,
            a_to_b,
        )?;

        require!(
            amount_out >= minimum_amount_out,
            SwapError::SlippageExceeded
        );

        if a_to_b {
            require!(
                ctx.accounts.vault_b.amount >= amount_out,
                SwapError::InsufficientLiquidity
            );
        } else {
            require!(
                ctx.accounts.vault_a.amount >= amount_out,
                SwapError::InsufficientLiquidity
            );
        }

        let signer_seeds: &[&[&[u8]]] = &[&[
            b"market",
            market.token_mint_a.as_ref(),
            market.token_mint_b.as_ref(),
            &[market.bump],
        ]];

        if a_to_b {
            let cpi_accounts = Transfer {
                from: ctx.accounts.user_token_a.to_account_info(),
                to: ctx.accounts.vault_a.to_account_info(),
                authority: ctx.accounts.user.to_account_info(),
            };
            let cpi_program = ctx.accounts.token_program.to_account_info();
            token::transfer(CpiContext::new(cpi_program, cpi_accounts), amount_in)?;

            let cpi_accounts = Transfer {
                from: ctx.accounts.vault_b.to_account_info(),
                to: ctx.accounts.user_token_b.to_account_info(),
                authority: market.to_account_info(),
            };
            let cpi_program = ctx.accounts.token_program.to_account_info();
            token::transfer(
                CpiContext::new_with_signer(cpi_program, cpi_accounts, signer_seeds),
                amount_out,
            )?;

            market.total_volume_a = market
                .total_volume_a
                .checked_add(amount_in)
                .ok_or(SwapError::CalculationOverflow)?;
            market.total_volume_b = market
                .total_volume_b
                .checked_add(amount_out)
                .ok_or(SwapError::CalculationOverflow)?;
        } else {
            let cpi_accounts = Transfer {
                from: ctx.accounts.user_token_b.to_account_info(),
                to: ctx.accounts.vault_b.to_account_info(),
                authority: ctx.accounts.user.to_account_info(),
            };
            let cpi_program = ctx.accounts.token_program.to_account_info();
            token::transfer(CpiContext::new(cpi_program, cpi_accounts), amount_in)?;

            let cpi_accounts = Transfer {
                from: ctx.accounts.vault_a.to_account_info(),
                to: ctx.accounts.user_token_a.to_account_info(),
                authority: market.to_account_info(),
            };
            let cpi_program = ctx.accounts.token_program.to_account_info();
            token::transfer(
                CpiContext::new_with_signer(cpi_program, cpi_accounts, signer_seeds),
                amount_out,
            )?;

            market.total_volume_b = market
                .total_volume_b
                .checked_add(amount_in)
                .ok_or(SwapError::CalculationOverflow)?;
            market.total_volume_a = market
                .total_volume_a
                .checked_add(amount_out)
                .ok_or(SwapError::CalculationOverflow)?;
        }

        market.total_swaps = market
            .total_swaps
            .checked_add(1)
            .ok_or(SwapError::CalculationOverflow)?;

        emit!(SwapExecuted {
            market: market.key(),
            user: ctx.accounts.user.key(),
            amount_in,
            amount_out,
            a_to_b,
        });

        Ok(())
    }
}

fn calculate_swap_output(
    amount_in: u64,
    price: u64,
    fee_rate: u16,
    decimals_a: u8,
    decimals_b: u8,
    a_to_b: bool,
) -> Result<u64> {
    const PRICE_DECIMAL_FACTOR: u128 = 1_000_000u128;

    let amount_in_128 = amount_in as u128;

    let fee_amount = amount_in_128
        .checked_mul(fee_rate as u128)
        .ok_or(SwapError::CalculationOverflow)?
        .checked_div(10_000u128)
        .ok_or(SwapError::CalculationOverflow)?;

    let amount_after_fee = amount_in_128
        .checked_sub(fee_amount)
        .ok_or(SwapError::CalculationOverflow)?;

    if a_to_b {
        let numerator = amount_after_fee
            .checked_mul(price as u128)
            .ok_or(SwapError::CalculationOverflow)?
            .checked_mul(10u128.pow(decimals_b as u32))
            .ok_or(SwapError::CalculationOverflow)?;

        let denominator = PRICE_DECIMAL_FACTOR
            .checked_mul(10u128.pow(decimals_a as u32))
            .ok_or(SwapError::CalculationOverflow)?;

        let amount_out = numerator
            .checked_div(denominator)
            .ok_or(SwapError::CalculationOverflow)?;

        Ok(amount_out as u64)
    } else {
        let numerator = amount_after_fee
            .checked_mul(PRICE_DECIMAL_FACTOR)
            .ok_or(SwapError::CalculationOverflow)?
            .checked_mul(10u128.pow(decimals_a as u32))
            .ok_or(SwapError::CalculationOverflow)?;

        let denominator = (price as u128)
            .checked_mul(10u128.pow(decimals_b as u32))
            .ok_or(SwapError::CalculationOverflow)?;

        require!(denominator > 0, SwapError::InvalidPrice);

        let amount_out = numerator
            .checked_div(denominator)
            .ok_or(SwapError::CalculationOverflow)?;

        Ok(amount_out as u64)
    }
}

// ========== Accounts ==========

#[derive(Accounts)]
pub struct InitializeMarket<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + 32 + 32 + 32 + 8 + 2 + 1 + 1 + 1 + 1 + 8 + 8 + 8,
        seeds = [b"market", token_mint_a.key().as_ref(), token_mint_b.key().as_ref()],
        bump
    )]
    pub market: Account<'info, MarketAccount>,

    pub token_mint_a: Account<'info, Mint>,
    pub token_mint_b: Account<'info, Mint>,

    #[account(
        init,
        payer = authority,
        token::mint = token_mint_a,
        token::authority = market,
        seeds = [b"vault_a", market.key().as_ref()],
        bump,
    )]
    pub vault_a: Account<'info, TokenAccount>,

    #[account(
        init,
        payer = authority,
        token::mint = token_mint_b,
        token::authority = market,
        seeds = [b"vault_b", market.key().as_ref()],
        bump,
    )]
    pub vault_b: Account<'info, TokenAccount>,

    #[account(mut)]
    pub authority: Signer<'info>,

    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct SetPrice<'info> {
    #[account(
        mut,
        seeds = [b"market", token_mint_a.key().as_ref(), token_mint_b.key().as_ref()],
        bump,
        has_one = authority @ SwapError::Unauthorized
    )]
    pub market: Account<'info, MarketAccount>,

    pub token_mint_a: Account<'info, Mint>,
    pub token_mint_b: Account<'info, Mint>,

    pub authority: Signer<'info>,
}

#[derive(Accounts)]
pub struct SetFeeRate<'info> {
    #[account(
        mut,
        seeds = [b"market", token_mint_a.key().as_ref(), token_mint_b.key().as_ref()],
        bump,
        has_one = authority @ SwapError::Unauthorized
    )]
    pub market: Account<'info, MarketAccount>,

    pub token_mint_a: Account<'info, Mint>,
    pub token_mint_b: Account<'info, Mint>,

    pub authority: Signer<'info>,
}

#[derive(Accounts)]
pub struct SetPaused<'info> {
    #[account(
        mut,
        seeds = [b"market", token_mint_a.key().as_ref(), token_mint_b.key().as_ref()],
        bump,
        has_one = authority @ SwapError::Unauthorized
    )]
    pub market: Account<'info, MarketAccount>,

    pub token_mint_a: Account<'info, Mint>,
    pub token_mint_b: Account<'info, Mint>,

    pub authority: Signer<'info>,
}

#[derive(Accounts)]
pub struct AddLiquidity<'info> {
    pub token_mint_a: Account<'info, Mint>,
    pub token_mint_b: Account<'info, Mint>,

    #[account(
        mut,
        seeds = [b"market", token_mint_a.key().as_ref(), token_mint_b.key().as_ref()],
        bump
    )]
    pub market: Account<'info, MarketAccount>,

    #[account(
        mut,
        seeds = [b"vault_a", market.key().as_ref()],
        bump,
    )]
    pub vault_a: Account<'info, TokenAccount>,

    #[account(
        mut,
        seeds = [b"vault_b", market.key().as_ref()],
        bump,
    )]
    pub vault_b: Account<'info, TokenAccount>,

    #[account(mut)]
    pub authority_token_a: Account<'info, TokenAccount>,

    #[account(mut)]
    pub authority_token_b: Account<'info, TokenAccount>,

    pub authority: Signer<'info>,

    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct RemoveLiquidity<'info> {
    pub token_mint_a: Account<'info, Mint>,
    pub token_mint_b: Account<'info, Mint>,

    #[account(
        mut,
        seeds = [b"market", token_mint_a.key().as_ref(), token_mint_b.key().as_ref()],
        bump,
        has_one = authority @ SwapError::Unauthorized
    )]
    pub market: Account<'info, MarketAccount>,

    #[account(
        mut,
        seeds = [b"vault_a", market.key().as_ref()],
        bump,
    )]
    pub vault_a: Account<'info, TokenAccount>,

    #[account(
        mut,
        seeds = [b"vault_b", market.key().as_ref()],
        bump,
    )]
    pub vault_b: Account<'info, TokenAccount>,

    #[account(mut)]
    pub authority_token_a: Account<'info, TokenAccount>,

    #[account(mut)]
    pub authority_token_b: Account<'info, TokenAccount>,

    pub authority: Signer<'info>,

    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct Swap<'info> {
    #[account(
        mut,
        seeds = [b"market", token_mint_a.key().as_ref(), token_mint_b.key().as_ref()],
        bump
    )]
    pub market: Account<'info, MarketAccount>,

    pub token_mint_a: Account<'info, Mint>,
    pub token_mint_b: Account<'info, Mint>,

    #[account(
        mut,
        seeds = [b"vault_a", market.key().as_ref()],
        bump,
    )]
    pub vault_a: Account<'info, TokenAccount>,

    #[account(
        mut,
        seeds = [b"vault_b", market.key().as_ref()],
        bump,
    )]
    pub vault_b: Account<'info, TokenAccount>,

    #[account(mut)]
    pub user_token_a: Account<'info, TokenAccount>,

    #[account(mut)]
    pub user_token_b: Account<'info, TokenAccount>,

    #[account(mut)]
    pub user: Signer<'info>,

    pub token_program: Program<'info, Token>,
}

// ========== State ==========

#[account]
pub struct MarketAccount {
    pub authority: Pubkey,
    pub token_mint_a: Pubkey,
    pub token_mint_b: Pubkey,
    pub price: u64,
    pub fee_rate: u16,
    pub decimals_a: u8,
    pub decimals_b: u8,
    pub bump: u8,
    pub is_paused: bool,
    pub total_swaps: u64,
    pub total_volume_a: u64,
    pub total_volume_b: u64,
}

// ========== Events ==========

#[event]
pub struct MarketInitialized {
    pub market: Pubkey,
    pub token_mint_a: Pubkey,
    pub token_mint_b: Pubkey,
    pub price: u64,
    pub fee_rate: u16,
}

#[event]
pub struct PriceUpdated {
    pub market: Pubkey,
    pub new_price: u64,
}

#[event]
pub struct FeeRateUpdated {
    pub market: Pubkey,
    pub new_fee_rate: u16,
}

#[event]
pub struct MarketPaused {
    pub market: Pubkey,
    pub paused: bool,
}

#[event]
pub struct LiquidityAdded {
    pub market: Pubkey,
    pub amount_a: u64,
    pub amount_b: u64,
}

#[event]
pub struct LiquidityRemoved {
    pub market: Pubkey,
    pub amount_a: u64,
    pub amount_b: u64,
}

#[event]
pub struct SwapExecuted {
    pub market: Pubkey,
    pub user: Pubkey,
    pub amount_in: u64,
    pub amount_out: u64,
    pub a_to_b: bool,
}

// ========== Errors ==========

#[error_code]
pub enum SwapError {
    #[msg("You are not authorized to perform this action.")]
    Unauthorized,

    #[msg("Exchange rate has not been set.")]
    PriceNotSet,

    #[msg("Invalid price (must be greater than zero).")]
    InvalidPrice,

    #[msg("Invalid fee rate (must be between 0 and 1000 basis points).")]
    InvalidFeeRate,

    #[msg("Invalid decimals (must be between 0 and 18).")]
    InvalidDecimals,

    #[msg("Token mints must be different.")]
    SameTokenMints,

    #[msg("Amount out is less than minimum amount out (slippage exceeded).")]
    SlippageExceeded,

    #[msg("Insufficient liquidity in vault.")]
    InsufficientLiquidity,

    #[msg("The amount must be greater than zero.")]
    ZeroAmount,

    #[msg("Arithmetic overflow during calculation.")]
    CalculationOverflow,

    #[msg("Market is currently paused.")]
    MarketPaused,
}
