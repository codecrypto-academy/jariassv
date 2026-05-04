use anchor_lang::prelude::*;

declare_id!("DDzK9TJccscemdYs1wBisKNevMuNCj4MBiF9KnkPq9Jw");

#[program]
pub mod subastas {
    use super::*;

    pub fn crear_subasta(
        ctx: Context<CrearSubastaContext>,
        id: u64,
        nombre: String,
        descripcion: String,
        importe_minimo: u64,
        fecha_inicio: u64,
        fecha_fin: u64,
    ) -> Result<()> {
        require!(fecha_fin > fecha_inicio, SubastasError::FechasInvalidas);

        let subasta = &mut ctx.accounts.subasta;
        subasta.id = id;
        subasta.nombre = nombre;
        subasta.descripcion = descripcion;
        subasta.importe_minimo = importe_minimo;
        subasta.fecha_inicio = fecha_inicio;
        subasta.fecha_fin = fecha_fin;
        subasta.estado = 0;
        subasta.creador = *ctx.accounts.user.key;
        subasta.ganador = Pubkey::default();
        subasta.importe_ganador = 0;
        Ok(())
    }

    pub fn iniciar_subasta(ctx: Context<IniciarSubastaContext>, id: u64) -> Result<()> {
        let subasta = &mut ctx.accounts.subasta;
        require!(subasta.id == id, SubastasError::IdSubastaNoCoincide);
        require!(subasta.estado == 0, SubastasError::SubastaYaIniciada);
        subasta.estado = 1;
        Ok(())
    }

    pub fn crear_puja(
        ctx: Context<CrearPujaContext>,
        id_subasta: u64,
        id_puja: u64,
        importe_puja: u64,
        ts: u64,
    ) -> Result<()> {
        let puja = &mut ctx.accounts.puja;
        let subasta = &mut ctx.accounts.subasta;

        require!(subasta.id == id_subasta, SubastasError::IdSubastaNoCoincide);
        require!(subasta.estado == 1, SubastasError::SubastaNoIniciada);
        require!(ts < subasta.fecha_fin, SubastasError::SubastaYaFinalizada);

        if subasta.importe_ganador == 0 {
            require!(
                importe_puja >= subasta.importe_minimo,
                SubastasError::PujaDemasiadoBaja
            );
        } else {
            require!(
                importe_puja > subasta.importe_ganador,
                SubastasError::PujaDemasiadoBaja
            );
        }

        subasta.ganador = *ctx.accounts.user.key;
        subasta.importe_ganador = importe_puja;

        puja.id = id_puja;
        puja.importe_puja = importe_puja;
        puja.ts = ts;
        puja.pk = *ctx.accounts.user.key;
        Ok(())
    }

    pub fn finalizar_subasta(ctx: Context<FinalizarSubastaContext>, id: u64, ts: u64) -> Result<()> {
        let subasta = &mut ctx.accounts.subasta;
        require!(subasta.id == id, SubastasError::IdSubastaNoCoincide);
        require!(subasta.estado == 1, SubastasError::SubastaNoIniciada);
        require!(ts >= subasta.fecha_fin, SubastasError::SubastaAunNoFinalizada);
        subasta.estado = 2;
        Ok(())
    }
}

#[account]
#[derive(InitSpace)]
pub struct Subasta {
    pub id: u64,
    #[max_len(32)]
    pub nombre: String,
    #[max_len(128)]
    pub descripcion: String,
    pub importe_minimo: u64,
    pub fecha_inicio: u64,
    pub fecha_fin: u64,
    pub estado: u64,
    pub creador: Pubkey,
    pub ganador: Pubkey,
    pub importe_ganador: u64,
}

#[account]
#[derive(InitSpace)]
pub struct Puja {
    pub id: u64,
    pub importe_puja: u64,
    pub ts: u64,
    pub pk: Pubkey,
}

#[derive(Accounts)]
#[instruction(id: u64)]
pub struct CrearSubastaContext<'info> {
    #[account(
        init,
        payer = user,
        space = 8 + Subasta::INIT_SPACE,
        seeds = [b"subasta33", id.to_le_bytes().as_ref()],
        bump
    )]
    pub subasta: Account<'info, Subasta>,

    #[account(mut)]
    pub user: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(id: u64)]
pub struct IniciarSubastaContext<'info> {
    #[account(
        mut,
        seeds = [b"subasta33", id.to_le_bytes().as_ref()],
        bump
    )]
    pub subasta: Account<'info, Subasta>,
    pub user: Signer<'info>,
}

#[derive(Accounts)]
#[instruction(id_subasta: u64, id_puja: u64)]
pub struct CrearPujaContext<'info> {
    #[account(
        mut,
        seeds = [b"subasta33", id_subasta.to_le_bytes().as_ref()],
        bump
    )]
    pub subasta: Account<'info, Subasta>,

    #[account(
        init,
        payer = user,
        space = 8 + Puja::INIT_SPACE,
        seeds = [
            b"puja33",
            subasta.key().as_ref(),
            user.key().as_ref(),
            id_puja.to_le_bytes().as_ref()
        ],
        bump
    )]
    pub puja: Account<'info, Puja>,

    #[account(mut)]
    pub user: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
#[instruction(id: u64, ts: u64)]
pub struct FinalizarSubastaContext<'info> {
    #[account(
        mut,
        seeds = [b"subasta33", id.to_le_bytes().as_ref()],
        bump
    )]
    pub subasta: Account<'info, Subasta>,
    pub user: Signer<'info>,
}

#[error_code]
pub enum SubastasError {
    #[msg("La subasta ya ha sido iniciada")]
    SubastaYaIniciada,
    #[msg("La subasta no ha sido iniciada")]
    SubastaNoIniciada,
    #[msg("La subasta ya ha sido finalizada (período de pujas cerrado)")]
    SubastaYaFinalizada,
    #[msg("La subasta aún no puede finalizarse")]
    SubastaAunNoFinalizada,
    #[msg("La puja es demasiado baja")]
    PujaDemasiadoBaja,
    #[msg("Las fechas de la subasta no son válidas")]
    FechasInvalidas,
    #[msg("El id de subasta no coincide con la cuenta")]
    IdSubastaNoCoincide,
}
