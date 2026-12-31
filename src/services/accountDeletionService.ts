import { supabase } from '~/lib/supabase';

/** A limpeza já começou: não dá mais para desistir da exclusão. */
export class AccountPurgingError extends Error {}

const PURGING = 'CT001';

export const accountDeletionService = {
  /** Quando a conta será apagada. Nulo se a exclusão não foi pedida. */
  async getPurgeDate(): Promise<string | null> {
    const { data, error } = await supabase.rpc('account_purge_date');
    if (error) throw error;
    return data;
  },

  /** Atendimentos que o pedido de exclusão cancela. */
  async countFutureAppointments(): Promise<number> {
    const { data, error } = await supabase.rpc('account_future_appointments');
    if (error) throw error;
    return data;
  },

  /** Repetir é seguro: a data não muda. */
  async requestDeletion(): Promise<string> {
    const { data, error } = await supabase.rpc('request_account_deletion');
    if (error) throw error;
    return data;
  },

  async cancelDeletion(): Promise<void> {
    const { error } = await supabase.rpc('cancel_account_deletion');
    if (error?.code === PURGING) throw new AccountPurgingError(error.message);
    if (error) throw error;
  },
};
