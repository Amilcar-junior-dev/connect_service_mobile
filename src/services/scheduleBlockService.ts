import { supabase } from '~/lib/supabase';
import { ScheduleBlock } from '~/models/company.model';

import { getCompanyId } from './currentCompany';

const COLUMNS = 'id, start_date, end_date, start_time, end_time, reason';

export const scheduleBlockService = {
  /** Folgas da empresa toda que ainda não terminaram, da mais próxima para a mais distante. */
  async fetchBlocks(today: string): Promise<ScheduleBlock[]> {
    const companyId = await getCompanyId();
    const { data, error } = await supabase
      .from('schedule_blocks')
      .select(COLUMNS)
      .eq('company_id', companyId)
      .is('employee_id', null)
      .gte('end_date', today)
      .order('start_date', { ascending: true });
    if (error) throw error;
    return data;
  },

  async createBlock(block: Omit<ScheduleBlock, 'id'>): Promise<ScheduleBlock> {
    const companyId = await getCompanyId();
    const { data, error } = await supabase
      .from('schedule_blocks')
      .insert({ ...block, company_id: companyId })
      .select(COLUMNS)
      .single();
    if (error) throw error;
    return data;
  },

  async deleteBlock(id: string): Promise<void> {
    const companyId = await getCompanyId();
    const { data, error } = await supabase
      .from('schedule_blocks')
      .delete()
      .eq('id', id)
      .eq('company_id', companyId)
      .select('id');
    if (error) throw error;
    if (!data?.length) throw new Error('Folga não encontrada');
  },
};
