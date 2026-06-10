import { Injectable } from '@nestjs/common';
import { getSupabaseClient } from '@/storage/database/supabase-client';

export interface WorkRecord {
  id: string;
  project_name: string;
  work_type: string;
  quadrant: string;
  work_content: string;
  record_date: string;
  created_at: string;
  updated_at: string | null;
}

export interface WeeklyReportItem {
  quadrant: string;
  records: WorkRecord[];
  count: number;
}

export interface WeeklyReport {
  start_date: string;
  end_date: string;
  items: WeeklyReportItem[];
  total_count: number;
}

const QUADRANT_ORDER = ['Q1', 'Q2', 'Q3', 'Q4'];

const QUADRANT_LABEL_MAP: Record<string, string> = {
  Q1: '重要且紧急',
  Q2: '重要不紧急',
  Q3: '紧急不重要',
  Q4: '不紧急不重要',
};

@Injectable()
export class WorkRecordsService {
  private getClient() {
    return getSupabaseClient();
  }

  async create(data: {
    project_name: string;
    work_type: string;
    quadrant: string;
    work_content: string;
    record_date: string;
  }): Promise<WorkRecord> {
    const client = this.getClient();
    const { data: record, error } = await client
      .from('work_records')
      .insert({
        project_name: data.project_name,
        work_type: data.work_type,
        quadrant: data.quadrant,
        work_content: data.work_content,
        record_date: data.record_date,
      })
      .select()
      .single();

    if (error) throw new Error(`创建记录失败: ${error.message}`);
    return record as WorkRecord;
  }

  async findAll(params: {
    record_date?: string;
    quadrant?: string;
    work_type?: string;
    start_date?: string;
    end_date?: string;
    order_by?: string;
    order_direction?: 'asc' | 'desc';
  }): Promise<WorkRecord[]> {
    const client = this.getClient();
    let query = client.from('work_records').select('*');

    if (params.record_date) {
      query = query.eq('record_date', params.record_date);
    }
    if (params.quadrant) {
      query = query.eq('quadrant', params.quadrant);
    }
    if (params.work_type) {
      query = query.eq('work_type', params.work_type);
    }
    if (params.start_date) {
      query = query.gte('record_date', params.start_date);
    }
    if (params.end_date) {
      query = query.lte('record_date', params.end_date);
    }

    const orderCol = params.order_by || 'record_date';
    const orderDir = params.order_direction || 'desc';
    query = query.order(orderCol, { ascending: orderDir === 'asc' });

    const { data, error } = await query;
    if (error) throw new Error(`查询记录失败: ${error.message}`);
    return (data || []) as WorkRecord[];
  }

  async findOne(id: string): Promise<WorkRecord | null> {
    const client = this.getClient();
    const { data, error } = await client
      .from('work_records')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw new Error(`查询记录失败: ${error.message}`);
    return data as WorkRecord | null;
  }

  async update(
    id: string,
    data: {
      project_name?: string;
      work_type?: string;
      quadrant?: string;
      work_content?: string;
      record_date?: string;
    },
  ): Promise<WorkRecord> {
    const client = this.getClient();
    const updateData: Record<string, any> = { ...data, updated_at: new Date().toISOString() };
    const { data: record, error } = await client
      .from('work_records')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw new Error(`更新记录失败: ${error.message}`);
    return record as WorkRecord;
  }

  async remove(id: string): Promise<void> {
    const client = this.getClient();
    const { error } = await client
      .from('work_records')
      .delete()
      .eq('id', id);

    if (error) throw new Error(`删除记录失败: ${error.message}`);
  }

  async getWeeklyReport(date?: string): Promise<WeeklyReport> {
    const targetDate = date ? new Date(date) : new Date();
    const dayOfWeek = targetDate.getDay();
    const diff = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

    const monday = new Date(targetDate);
    monday.setDate(targetDate.getDate() - diff);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    const startDate = monday.toISOString().split('T')[0];
    const endDate = sunday.toISOString().split('T')[0];

    const records = await this.findAll({
      start_date: startDate,
      end_date: endDate,
      order_by: 'record_date',
      order_direction: 'asc',
    });

    const items: WeeklyReportItem[] = QUADRANT_ORDER.map((q) => {
      const categoryRecords = records.filter((r) => r.quadrant === q);
      return {
        quadrant: q,
        records: categoryRecords,
        count: categoryRecords.length,
      };
    });

    return {
      start_date: startDate,
      end_date: endDate,
      items,
      total_count: records.length,
    };
  }
}