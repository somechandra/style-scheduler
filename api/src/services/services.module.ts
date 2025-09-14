import { Module } from '@nestjs/common';
import { ServicesService } from './services.service';
import { ServicesController } from './services.controller';
import { StaffService } from './staff.service';
import { StaffController } from './staff.controller';

@Module({
  controllers: [ServicesController, StaffController],
  providers: [ServicesService, StaffService],
  exports: [ServicesService, StaffService],
})
export class ServicesModule {}