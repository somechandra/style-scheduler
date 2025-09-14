import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, IsBoolean, IsArray, MinLength } from 'class-validator';

export class CreateStaffDto {
  @ApiProperty({ example: 'John Smith' })
  @IsString()
  @MinLength(2)
  name: string;

  @ApiProperty({ example: 'Expert hair stylist with 10+ years experience', required: false })
  @IsOptional()
  @IsString()
  bio?: string;

  @ApiProperty({ example: ['Hair Cutting', 'Hair Coloring', 'Styling'], required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  specialties?: string[];
}

export class UpdateStaffDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  bio?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  specialties?: string[];

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class StaffResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  bio?: string;

  @ApiProperty()
  specialties: string[];

  @ApiProperty()
  active: boolean;

  @ApiProperty()
  services?: Array<{
    id: string;
    name: string;
    category: string;
    durationMinutes: number;
    priceCents?: number;
  }>;
}