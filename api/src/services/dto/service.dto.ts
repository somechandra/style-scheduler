import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsEnum, IsNumber, IsOptional, IsBoolean, Min, Max, IsArray, IsUUID } from 'class-validator';
import { ServiceCategory } from '@prisma/client';

export class CreateServiceDto {
  @ApiProperty({ example: 'Haircut and Style' })
  @IsString()
  name: string;

  @ApiProperty({ enum: ServiceCategory, example: ServiceCategory.hair })
  @IsEnum(ServiceCategory)
  category: ServiceCategory;

  @ApiProperty({ example: 60, description: 'Duration in minutes' })
  @IsNumber()
  @Min(15)
  @Max(480)
  durationMinutes: number;

  @ApiProperty({ example: 5000, description: 'Price in cents', required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  priceCents?: number;

  @ApiProperty({ example: 1, description: 'Number of customers that can book the same slot' })
  @IsNumber()
  @Min(1)
  @Max(50)
  capacityPerSlot: number;

  @ApiProperty({ example: true, description: 'Whether this service requires a specific staff member' })
  @IsBoolean()
  requiresStaff: boolean;

  @ApiProperty({ example: ['staff-uuid-1', 'staff-uuid-2'], required: false, description: 'Staff members who can provide this service' })
  @IsOptional()
  @IsArray()
  @IsUUID(4, { each: true })
  staffIds?: string[];
}

export class UpdateServiceDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiProperty({ enum: ServiceCategory, required: false })
  @IsOptional()
  @IsEnum(ServiceCategory)
  category?: ServiceCategory;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(15)
  @Max(480)
  durationMinutes?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  priceCents?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(50)
  capacityPerSlot?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  requiresStaff?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsArray()
  @IsUUID(4, { each: true })
  staffIds?: string[];
}

export class ServiceResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ enum: ServiceCategory })
  category: ServiceCategory;

  @ApiProperty()
  durationMinutes: number;

  @ApiProperty()
  priceCents?: number;

  @ApiProperty()
  capacityPerSlot: number;

  @ApiProperty()
  requiresStaff: boolean;

  @ApiProperty()
  active: boolean;

  @ApiProperty()
  staff?: Array<{
    id: string;
    name: string;
    bio?: string;
    specialties: string[];
  }>;
}

export class ServiceFilterDto {
  @ApiProperty({ enum: ServiceCategory, required: false })
  @IsOptional()
  @IsEnum(ServiceCategory)
  category?: ServiceCategory;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  minPrice?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxPrice?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(15)
  maxDuration?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}