import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsEmail, IsOptional, IsPhoneNumber, IsObject, IsNumber, Min, Max, IsEnum, IsArray } from 'class-validator';
import { SalonStatus, AdminAction } from '@prisma/client';

export class CreateSalonDto {
  @ApiProperty({ example: 'Bella Hair Salon' })
  @IsString()
  name: string;

  @ApiProperty({ example: 'Premium hair styling and treatment services', required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ example: '+1234567890', required: false })
  @IsOptional()
  @IsPhoneNumber()
  phone?: string;

  @ApiProperty({ example: 'salon@example.com', required: false })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiProperty({ example: '123 Main Street, City, State 12345' })
  @IsString()
  addressText: string;

  @ApiProperty({
    example: { latitude: 40.7128, longitude: -74.0060 },
    description: 'Geographic coordinates of the salon'
  })
  @IsObject()
  coordinates: {
    latitude: number;
    longitude: number;
  };

  @ApiProperty({
    example: {
      1: [{ start: '09:00', end: '18:00' }],
      2: [{ start: '09:00', end: '18:00' }],
      3: [{ start: '09:00', end: '18:00' }],
      4: [{ start: '09:00', end: '18:00' }],
      5: [{ start: '09:00', end: '18:00' }],
      6: [{ start: '10:00', end: '16:00' }],
      0: []
    },
    description: 'Weekly opening hours (0=Sunday, 1=Monday, etc.)'
  })
  @IsObject()
  openHours: Record<string, Array<{ start: string; end: string }>>;
}

export class UpdateSalonDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsPhoneNumber()
  phone?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  addressText?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsObject()
  coordinates?: {
    latitude: number;
    longitude: number;
  };

  @ApiProperty({ required: false })
  @IsOptional()
  @IsObject()
  openHours?: Record<string, Array<{ start: string; end: string }>>;
}

export class SalonResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  description?: string;

  @ApiProperty()
  phone?: string;

  @ApiProperty()
  email?: string;

  @ApiProperty()
  addressText?: string;

  @ApiProperty({ enum: SalonStatus })
  status: SalonStatus;

  @ApiProperty()
  openHours: any;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;

  @ApiProperty()
  owner?: {
    id: string;
    name?: string;
    email?: string;
    phone?: string;
  };
}

export class SalonSearchDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng?: number;

  @ApiProperty({ required: false, default: 10 })
  @IsOptional()
  @IsNumber()
  @Min(0.1)
  @Max(100)
  radius?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  q?: string;

  @ApiProperty({ required: false, default: 1 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  page?: number;

  @ApiProperty({ required: false, default: 10 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(50)
  limit?: number;
}

export class AdminActionDto {
  @ApiProperty({ enum: AdminAction })
  @IsEnum(AdminAction)
  action: AdminAction;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class AdminAuditResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty({ enum: AdminAction })
  action: AdminAction;

  @ApiProperty()
  notes?: string;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  byUser: {
    id: string;
    name?: string;
    email?: string;
  };
}