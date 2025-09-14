import { ApiProperty } from '@nestjs/swagger';
import { IsUUID, IsDateString, IsNumber, Min, Max, IsEnum, IsOptional } from 'class-validator';
import { BookingStatus } from '@prisma/client';

export class CreateBookingDto {
  @ApiProperty({ example: 'service-uuid' })
  @IsUUID()
  serviceId: string;

  @ApiProperty({ example: 'staff-uuid', required: false })
  @IsOptional()
  @IsUUID()
  staffId?: string;

  @ApiProperty({ example: '2024-01-15T10:00:00Z' })
  @IsDateString()
  slotStart: string;

  @ApiProperty({ example: 1, description: 'Number of people for this booking' })
  @IsNumber()
  @Min(1)
  @Max(50)
  partySize: number;
}

export class UpdateBookingDto {
  @ApiProperty({ enum: BookingStatus, required: false })
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  slotStart?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(50)
  partySize?: number;
}

export class BookingResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  slotStart: Date;

  @ApiProperty()
  slotEnd: Date;

  @ApiProperty({ enum: BookingStatus })
  status: BookingStatus;

  @ApiProperty()
  partySize: number;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  user: {
    id: string;
    name?: string;
    email?: string;
    phone?: string;
  };

  @ApiProperty()
  salon: {
    id: string;
    name: string;
    addressText?: string;
  };

  @ApiProperty()
  service: {
    id: string;
    name: string;
    category: string;
    durationMinutes: number;
    priceCents?: number;
  };

  @ApiProperty({ required: false })
  staff?: {
    id: string;
    name: string;
  };
}

export class BookingFilterDto {
  @ApiProperty({ enum: BookingStatus, required: false })
  @IsOptional()
  @IsEnum(BookingStatus)
  status?: BookingStatus;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  salonId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  serviceId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsUUID()
  staffId?: string;
}