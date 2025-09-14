import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsPhoneNumber, IsString, MinLength, Matches, ValidateIf } from 'class-validator';

export class RequestOtpDto {
  @ApiProperty({ example: 'user@example.com', required: false })
  @IsOptional()
  @IsEmail()
  @ValidateIf(o => !o.phone)
  email?: string;

  @ApiProperty({ example: '+1234567890', required: false })
  @IsOptional()
  @IsPhoneNumber()
  @ValidateIf(o => !o.email)
  phone?: string;
}

export class VerifyOtpDto {
  @ApiProperty({ example: 'user@example.com', required: false })
  @IsOptional()
  @IsEmail()
  @ValidateIf(o => !o.phone)
  email?: string;

  @ApiProperty({ example: '+1234567890', required: false })
  @IsOptional()
  @IsPhoneNumber()
  @ValidateIf(o => !o.email)
  phone?: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @MinLength(4)
  @Matches(/^\d+$/, { message: 'OTP must contain only digits' })
  otp: string;

  @ApiProperty({ example: 'John Doe', required: false })
  @IsOptional()
  @IsString()
  @MinLength(2)
  name?: string;
}

export class RefreshTokenDto {
  @ApiProperty()
  @IsString()
  refreshToken: string;
}

export class AuthResponse {
  @ApiProperty()
  accessToken: string;

  @ApiProperty()
  refreshToken: string;

  @ApiProperty()
  user: {
    id: string;
    email?: string;
    phone?: string;
    name?: string;
    role: string;
  };
}

export class OtpResponse {
  @ApiProperty()
  message: string;

  @ApiProperty()
  identifier: string;
}