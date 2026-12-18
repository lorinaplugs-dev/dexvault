use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};

// Placeholder program id (sha256("dexvault-escrow") encoded as base58).
// Replace with the id printed by `anchor keys list` after `anchor keys sync`.
declare_id!("8swi9YprjQEqpifjGr45o2GTN3NxCQVB2dBEQcgUJHKm");

pub const CAMPAIGN_SEED: &[u8] = b"campaign";
pub const VAULT_SEED: &[u8] = b"vault";
pub const CONTRIBUTION_SEED: &[u8] = b"contribution";
pub const MAX_TITLE_LEN: usize = 80;
pub const MAX_URI_LEN: usize = 200;

#[program]
pub mod dexvault_escrow {
    use super::*;

    /// Create a campaign with a funding goal (lamports) and a deadline (unix seconds).
    /// `campaign_id` lets one creator run many campaigns.
    pub fn create_campaign(
        ctx: Context<CreateCampaign>,
        campaign_id: u64,
        title: String,
        metadata_uri: String,
        goal_lamports: u64,
        deadline: i64,
    ) -> Result<()> {
        require!(title.len() <= MAX_TITLE_LEN, DexvaultError::TitleTooLong);
        require!(metadata_uri.len() <= MAX_URI_LEN, DexvaultError::UriTooLong);
        require!(goal_lamports > 0, DexvaultError::InvalidGoal);

        let now = Clock::get()?.unix_timestamp;
        require!(deadline > now, DexvaultError::DeadlineInPast);

        let campaign = &mut ctx.accounts.campaign;
        campaign.creator = ctx.accounts.creator.key();
        campaign.campaign_id = campaign_id;
        campaign.title = title;
        campaign.metadata_uri = metadata_uri;
        campaign.goal_lamports = goal_lamports;
        campaign.raised_lamports = 0;
        campaign.deadline = deadline;
        campaign.created_at = now;
        campaign.claimed = false;
        campaign.bump = ctx.bumps.campaign;
        campaign.vault_bump = ctx.bumps.vault;

        emit!(CampaignCreated {
            campaign: campaign.key(),
            creator: campaign.creator,
            goal_lamports,
            deadline,
        });
        Ok(())
    }

    /// Contribute SOL into the campaign's escrow vault while it is active.
    pub fn contribute(ctx: Context<Contribute>, amount: u64) -> Result<()> {
        require!(amount > 0, DexvaultError::InvalidAmount);

        let now = Clock::get()?.unix_timestamp;
        let campaign = &ctx.accounts.campaign;
        require!(now < campaign.deadline, DexvaultError::CampaignEnded);
        require!(
            campaign.raised_lamports < campaign.goal_lamports,
            DexvaultError::GoalAlreadyReached
        );

        transfer(
            CpiContext::new(
                ctx.accounts.system_program.key(),
                Transfer {
                    from: ctx.accounts.contributor.to_account_info(),
                    to: ctx.accounts.vault.to_account_info(),
                },
            ),
            amount,
        )?;

        let contribution = &mut ctx.accounts.contribution;
        if contribution.contributor == Pubkey::default() {
            contribution.contributor = ctx.accounts.contributor.key();
            contribution.campaign = ctx.accounts.campaign.key();
            contribution.bump = ctx.bumps.contribution;
        }
        contribution.amount = contribution
            .amount
            .checked_add(amount)
            .ok_or(DexvaultError::Overflow)?;

        let campaign = &mut ctx.accounts.campaign;
        campaign.raised_lamports = campaign
            .raised_lamports
            .checked_add(amount)
            .ok_or(DexvaultError::Overflow)?;

        emit!(ContributionMade {
            campaign: campaign.key(),
            contributor: ctx.accounts.contributor.key(),
            amount,
            raised_lamports: campaign.raised_lamports,
        });
        Ok(())
    }

    /// Creator withdraws the vault once the goal is reached.
    /// Allowed as soon as the goal is met (even before the deadline).
    pub fn claim_funds(ctx: Context<ClaimFunds>) -> Result<()> {
        let campaign = &ctx.accounts.campaign;
        require!(!campaign.claimed, DexvaultError::AlreadyClaimed);
        require!(
            campaign.raised_lamports >= campaign.goal_lamports,
            DexvaultError::GoalNotReached
        );

        let creator_key = campaign.creator;
        let campaign_id_bytes = campaign.campaign_id.to_le_bytes();
        let seeds: &[&[u8]] = &[
            VAULT_SEED,
            creator_key.as_ref(),
            &campaign_id_bytes,
            &[campaign.vault_bump],
        ];

        let vault_lamports = ctx.accounts.vault.lamports();
        let rent_min = Rent::get()?.minimum_balance(0);
        let payout = vault_lamports.saturating_sub(rent_min);
        require!(payout > 0, DexvaultError::NothingToClaim);

        transfer(
            CpiContext::new_with_signer(
                ctx.accounts.system_program.key(),
                Transfer {
                    from: ctx.accounts.vault.to_account_info(),
                    to: ctx.accounts.creator.to_account_info(),
                },
                &[seeds],
            ),
            payout,
        )?;

        ctx.accounts.campaign.claimed = true;

        emit!(FundsClaimed {
            campaign: ctx.accounts.campaign.key(),
            creator: creator_key,
            amount: payout,
        });
        Ok(())
    }

    /// Contributor reclaims their SOL after the deadline if the goal was not met.
    /// Callable by the contributor, or by anyone on the contributor's behalf
    /// (funds always go back to the original contributor) — this enables
    /// automatic refund cranking by a keeper.
    pub fn refund(ctx: Context<Refund>) -> Result<()> {
        let now = Clock::get()?.unix_timestamp;
        let campaign = &ctx.accounts.campaign;
        require!(now >= campaign.deadline, DexvaultError::CampaignStillActive);
        require!(
            campaign.raised_lamports < campaign.goal_lamports,
            DexvaultError::GoalReachedNoRefund
        );

        let amount = ctx.accounts.contribution.amount;
        require!(amount > 0, DexvaultError::NothingToRefund);

        let creator_key = campaign.creator;
        let campaign_id_bytes = campaign.campaign_id.to_le_bytes();
        let seeds: &[&[u8]] = &[
            VAULT_SEED,
            creator_key.as_ref(),
            &campaign_id_bytes,
            &[campaign.vault_bump],
        ];

        transfer(
            CpiContext::new_with_signer(
                ctx.accounts.system_program.key(),
                Transfer {
                    from: ctx.accounts.vault.to_account_info(),
                    to: ctx.accounts.contributor.to_account_info(),
                },
                &[seeds],
            ),
            amount,
        )?;

        let contribution = &mut ctx.accounts.contribution;
        contribution.amount = 0;
        contribution.refunded = true;

        let campaign = &mut ctx.accounts.campaign;
        campaign.refunded_lamports = campaign
            .refunded_lamports
            .checked_add(amount)
            .ok_or(DexvaultError::Overflow)?;

        emit!(RefundIssued {
            campaign: campaign.key(),
            contributor: ctx.accounts.contributor.key(),
            amount,
        });
        Ok(())
    }
}

#[derive(Accounts)]
#[instruction(campaign_id: u64)]
pub struct CreateCampaign<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,

    #[account(
        init,
        payer = creator,
        space = 8 + Campaign::INIT_SPACE,
        seeds = [CAMPAIGN_SEED, creator.key().as_ref(), &campaign_id.to_le_bytes()],
        bump
    )]
    pub campaign: Account<'info, Campaign>,

    /// Escrow vault: a program-owned, zero-data PDA that holds contributed lamports.
    #[account(
        mut,
        seeds = [VAULT_SEED, creator.key().as_ref(), &campaign_id.to_le_bytes()],
        bump
    )]
    pub vault: SystemAccount<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Contribute<'info> {
    #[account(mut)]
    pub contributor: Signer<'info>,

    #[account(
        mut,
        seeds = [CAMPAIGN_SEED, campaign.creator.as_ref(), &campaign.campaign_id.to_le_bytes()],
        bump = campaign.bump
    )]
    pub campaign: Account<'info, Campaign>,

    #[account(
        mut,
        seeds = [VAULT_SEED, campaign.creator.as_ref(), &campaign.campaign_id.to_le_bytes()],
        bump = campaign.vault_bump
    )]
    pub vault: SystemAccount<'info>,

    #[account(
        init_if_needed,
        payer = contributor,
        space = 8 + Contribution::INIT_SPACE,
        seeds = [CONTRIBUTION_SEED, campaign.key().as_ref(), contributor.key().as_ref()],
        bump
    )]
    pub contribution: Account<'info, Contribution>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct ClaimFunds<'info> {
    #[account(mut)]
    pub creator: Signer<'info>,

    #[account(
        mut,
        has_one = creator @ DexvaultError::Unauthorized,
        seeds = [CAMPAIGN_SEED, creator.key().as_ref(), &campaign.campaign_id.to_le_bytes()],
        bump = campaign.bump
    )]
    pub campaign: Account<'info, Campaign>,

    #[account(
        mut,
        seeds = [VAULT_SEED, creator.key().as_ref(), &campaign.campaign_id.to_le_bytes()],
        bump = campaign.vault_bump
    )]
    pub vault: SystemAccount<'info>,

    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Refund<'info> {
    /// Anyone may crank a refund; lamports always return to `contributor`.
    pub cranker: Signer<'info>,

    /// CHECK: validated by the contribution account's `has_one = contributor`.
    #[account(mut)]
    pub contributor: UncheckedAccount<'info>,

    #[account(
        mut,
        seeds = [CAMPAIGN_SEED, campaign.creator.as_ref(), &campaign.campaign_id.to_le_bytes()],
        bump = campaign.bump
    )]
    pub campaign: Account<'info, Campaign>,

    #[account(
        mut,
        seeds = [VAULT_SEED, campaign.creator.as_ref(), &campaign.campaign_id.to_le_bytes()],
        bump = campaign.vault_bump
    )]
    pub vault: SystemAccount<'info>,

    #[account(
        mut,
        has_one = campaign,
        has_one = contributor,
        seeds = [CONTRIBUTION_SEED, campaign.key().as_ref(), contributor.key().as_ref()],
        bump = contribution.bump
    )]
    pub contribution: Account<'info, Contribution>,

    pub system_program: Program<'info, System>,
}

#[account]
#[derive(InitSpace)]
pub struct Campaign {
    pub creator: Pubkey,
    pub campaign_id: u64,
    #[max_len(MAX_TITLE_LEN)]
    pub title: String,
    #[max_len(MAX_URI_LEN)]
    pub metadata_uri: String,
    pub goal_lamports: u64,
    pub raised_lamports: u64,
    pub refunded_lamports: u64,
    pub deadline: i64,
    pub created_at: i64,
    pub claimed: bool,
    pub bump: u8,
    pub vault_bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct Contribution {
    pub campaign: Pubkey,
    pub contributor: Pubkey,
    pub amount: u64,
    pub refunded: bool,
    pub bump: u8,
}

#[event]
pub struct CampaignCreated {
    pub campaign: Pubkey,
    pub creator: Pubkey,
    pub goal_lamports: u64,
    pub deadline: i64,
}

#[event]
pub struct ContributionMade {
    pub campaign: Pubkey,
    pub contributor: Pubkey,
    pub amount: u64,
    pub raised_lamports: u64,
}

#[event]
pub struct FundsClaimed {
    pub campaign: Pubkey,
    pub creator: Pubkey,
    pub amount: u64,
}

#[event]
pub struct RefundIssued {
    pub campaign: Pubkey,
    pub contributor: Pubkey,
    pub amount: u64,
}

#[error_code]
pub enum DexvaultError {
    #[msg("Title is too long")]
    TitleTooLong,
    #[msg("Metadata URI is too long")]
    UriTooLong,
    #[msg("Funding goal must be greater than zero")]
    InvalidGoal,
    #[msg("Deadline must be in the future")]
    DeadlineInPast,
    #[msg("Amount must be greater than zero")]
    InvalidAmount,
    #[msg("Campaign deadline has passed")]
    CampaignEnded,
    #[msg("Campaign is already fully funded")]
    GoalAlreadyReached,
    #[msg("Campaign goal has not been reached")]
    GoalNotReached,
    #[msg("Funds have already been claimed")]
    AlreadyClaimed,
    #[msg("Nothing to claim")]
    NothingToClaim,
    #[msg("Campaign is still active")]
    CampaignStillActive,
    #[msg("Goal was reached; contributions are not refundable")]
    GoalReachedNoRefund,
    #[msg("Nothing to refund")]
    NothingToRefund,
    #[msg("Only the campaign creator can do this")]
    Unauthorized,
    #[msg("Arithmetic overflow")]
    Overflow,
}
