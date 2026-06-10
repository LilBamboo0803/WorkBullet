import { Module } from '@nestjs/common';
import { AppController } from '@/app.controller';
import { AppService } from '@/app.service';
import { WorkRecordsModule } from '@/modules/work-records/work-records.module';

@Module({
  imports: [WorkRecordsModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
