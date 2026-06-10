import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { WorkRecordsService } from './work-records.service';

@Controller('work-records')
export class WorkRecordsController {
  constructor(private readonly service: WorkRecordsService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  async create(
    @Body()
    body: {
      project_name: string;
      work_type: string;
      swot_category: string;
      work_content: string;
      record_date: string;
    },
  ) {
    const record = await this.service.create(body);
    return { code: 200, msg: '创建成功', data: record };
  }

  @Get()
  async findAll(
    @Query('record_date') record_date?: string,
    @Query('swot_category') swot_category?: string,
    @Query('work_type') work_type?: string,
    @Query('start_date') start_date?: string,
    @Query('end_date') end_date?: string,
  ) {
    const records = await this.service.findAll({
      record_date,
      swot_category,
      work_type,
      start_date,
      end_date,
    });
    return { code: 200, msg: '查询成功', data: records };
  }

  @Get('weekly-report')
  async getWeeklyReport(@Query('date') date?: string) {
    const report = await this.service.getWeeklyReport(date);
    return { code: 200, msg: '查询成功', data: report };
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    const record = await this.service.findOne(id);
    return { code: 200, msg: '查询成功', data: record };
  }

  @Put(':id')
  @HttpCode(HttpStatus.OK)
  async update(
    @Param('id') id: string,
    @Body()
    body: {
      project_name?: string;
      work_type?: string;
      swot_category?: string;
      work_content?: string;
      record_date?: string;
    },
  ) {
    const record = await this.service.update(id, body);
    return { code: 200, msg: '更新成功', data: record };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  async remove(@Param('id') id: string) {
    await this.service.remove(id);
    return { code: 200, msg: '删除成功', data: null };
  }
}