import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsUUID, IsOptional, IsNumber, Min, Max, IsEnum } from 'class-validator';
import { AvailabilityType } from '@prisma/client';

export class GetAvailabilityDto {
  @ApiProperty({ example: '2024-01-15' })
  @IsDateString()
  dateFrom: string;

  @ApiProperty({ example: '2024-01-21' })
  @IsDateString()
  dateTo: string;

  @ApiProperty({ example: 'service-uuid', required: false })
  @IsOptional()
  @IsUUID()
  serviceId?: string;

  @ApiProperty({ example: 'staff-uuid', required: false })
  @IsOptional()
  @IsUUID()
  staffId?: string;

  @ApiProperty({ example: 15, description: 'Slot step in minutes', required: false })
  @IsOptional()
  @IsNumber()
  @Min(5)
  @Max(60)
  step?: number;
}

export class CreateManualAvailabilityDto {
  @ApiProperty({ example: 'staff-uuid', required: false })
  @IsOptional()
  @IsUUID()
  staffId?: string;

  @ApiProperty({ example: '2024-01-15T09:00:00Z' })
  @IsDateString()
  startTs: string;

  @ApiProperty({ example: '2024-01-15T17:00:00Z' })
  @IsDateString()
  endTs: string;

  @ApiProperty({ enum: AvailabilityType })
  @IsEnum(AvailabilityType)
  type: AvailabilityType;

  @ApiProperty({ example: 'Holiday break', required: false })
  @IsOptional()
  reason?: string;
}

export class UpdateManualAvailabilityDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  startTs?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  endTs?: string;

  @ApiProperty({ enum: AvailabilityType, required: false })
  @IsOptional()
  @IsEnum(AvailabilityType)
  type?: AvailabilityType;

  @ApiProperty({ required: false })
  @IsOptional()
  reason?: string;
}

export class AvailabilitySlot {
  @ApiProperty({ example: '2024-01-15T10:00:00Z' })
  start: Date;

  @ApiProperty({ example: '2024-01-15T11:00:00Z' })
  end: Date;

  @ApiProperty({ example: 3, description: 'Remaining capacity for this slot' })
  remaining: number;

  @ApiProperty({ example: 'slot-key-hash', description: 'Unique slot identifier' })
  slotKey: string;

  @ApiProperty({ example: 'staff-uuid', required: false })
  staffId?: string;
}

export class AvailabilityResponse {
  @ApiProperty({ type: [AvailabilitySlot] })
  slots: AvailabilitySlot[];

  @ApiProperty()
  serviceInfo?: {
    id: string;
    name: string;
    durationMinutes: number;
    capacityPerSlot: number;
  };
}

export class ManualAvailabilityResponse {
  @ApiProperty()
  id: string;

  @ApiProperty()
  staffId?: string;

  @ApiProperty()
  startTs: Date;

  @ApiProperty()
  endTs: Date;

  @ApiProperty({ enum: AvailabilityType })
  type: AvailabilityType;

  @ApiProperty()
  reason?: string;

  @ApiProperty()
  staff?: {
    id: string;
    name: string;
  };
}