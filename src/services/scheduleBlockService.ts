import { supabase } from '~/lib/supabase';
import { ScheduleBlock } from '~/models/company.model';

import { getCompanyId } from './currentCompany';

const COLUMNS = 'id, start_date, end_date, start_time, end_time, reason';

export const scheduleBlockService = {
  /** Folgas que ainda não terminaram, da mais próxima para a mais distante. Sem profissional, só as da empresa toda. */
  async fetchBlocks(today: string, employeeId?: string): Promise<ScheduleBlock[]> {
    const companyId = await getCompanyId();
    const blocks = supabase.from('schedule_blocks').select(COLUMNS).eq('company_id', companyId);
    const { data, error } = await (employeeId ? blocks.eq('employee_id', employeeId) : blocks.is('employee_id', null))
      .gte('end_date', today)
      .order('start_date', { ascending: true });
    if (error) throw error;
    return data;
  },

  /** Folgas que tocam o período: as da empresa toda e as do profissional. */
  async fetchBlocksBetween({ from, to, employeeId }: { from: string; to: string; employeeId: string }): Promise<ScheduleBlock[]> {
    const companyId = await getCompanyId();
    const { data, error } = await supabase
      .from('schedule_blocks')
      .select(COLUMNS)
      .eq('company_id', companyId)
      .or(`employee_id.is.null,employee_id.eq.${employeeId}`)
      .lte('start_date', to)
      .gte('end_date', from);
    if (error) throw error;
    return data;
  },

  async createBlock(block: Omit<ScheduleBlock, 'id'>, employeeId?: string): Promise<ScheduleBlock> {
    const companyId = await getCompanyId();
    const { data, error } = await supabase
      .from('schedule_blocks')
      .insert({ ...block, company_id: companyId, employee_id: employeeId ?? null })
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
