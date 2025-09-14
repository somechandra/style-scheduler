import { Injectable, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { RequestOtpDto, VerifyOtpDto, AuthResponse } from './dto/auth.dto';
import { Role } from '@prisma/client';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private redisService: RedisService,
  ) {}

  async requestOtp(dto: RequestOtpDto): Promise<{ message: string; identifier: string }> {
    const { email, phone } = dto;

    if (!email && !phone) {
      throw new BadRequestException('Either email or phone must be provided');
    }

    const identifier = email || phone;
    const otp = this.generateOtp();

    // Store OTP in Redis with 10 minute expiration
    await this.redisService.set(`otp:${identifier}`, otp, 600);

    // In production, send actual OTP via email/SMS
    // For now, we'll log it (remove in production)
    console.log(`OTP for ${identifier}: ${otp}`);

    // TODO: Send OTP via email/SMS service
    if (email) {
      await this.sendOtpEmail(email, otp);
    } else {
      await this.sendOtpSms(phone, otp);
    }

    return {
      message: `OTP sent to ${email ? 'email' : 'phone'}`,
      identifier,
    };
  }

  async verifyOtp(dto: VerifyOtpDto): Promise<AuthResponse> {
    const { email, phone, otp, name } = dto;
    const identifier = email || phone;

    if (!identifier) {
      throw new BadRequestException('Either email or phone must be provided');
    }

    // Verify OTP
    const storedOtp = await this.redisService.get(`otp:${identifier}`);
    if (!storedOtp || storedOtp !== otp) {
      throw new UnauthorizedException('Invalid or expired OTP');
    }

    // Delete OTP after successful verification
    await this.redisService.del(`otp:${identifier}`);

    // Find or create user
    let user = await this.prisma.user.findFirst({
      where: email ? { email } : { phone },
    });

    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email,
          phone,
          name,
          role: Role.customer,
        },
      });
    } else if (name && !user.name) {
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { name },
      });
    }

    return this.generateTokens(user);
  }

  async refreshToken(refreshToken: string): Promise<AuthResponse> {
    try {
      const payload = this.jwtService.verify(refreshToken, {
        secret: this.configService.get<string>('JWT_REFRESH_SECRET'),
      });

      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
      });

      if (!user) {
        throw new UnauthorizedException('User not found');
      }

      return this.generateTokens(user);
    } catch (error) {
      throw new UnauthorizedException('Invalid refresh token');
    }
  }

  private generateOtp(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  private async generateTokens(user: any): Promise<AuthResponse> {
    const payload = { sub: user.id, email: user.email, phone: user.phone, role: user.role };

    const accessToken = this.jwtService.sign(payload);
    const refreshToken = this.jwtService.sign(payload, {
      secret: this.configService.get<string>('JWT_REFRESH_SECRET', this.configService.get<string>('JWT_SECRET')),
      expiresIn: this.configService.get<string>('JWT_REFRESH_EXPIRES_IN', '7d'),
    });

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        phone: user.phone,
        name: user.name,
        role: user.role,
      },
    };
  }

  private async sendOtpEmail(email: string, otp: string): Promise<void> {
    // TODO: Implement email service integration (SendGrid/SES)
    console.log(`Sending OTP ${otp} to email ${email}`);
  }

  private async sendOtpSms(phone: string, otp: string): Promise<void> {
    // TODO: Implement SMS service integration (Twilio/AWS SNS)
    console.log(`Sending OTP ${otp} to phone ${phone}`);
  }

  async validateUser(payload: any) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
    });
    return user;
  }
}