import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { IsEnum, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import { Language } from '../database/entities';
import { AuthService } from './auth.service';

class RequestOtpDto {
  @ApiPropertyOptional({ example: '0911223344' }) @IsOptional() @IsString() @MaxLength(20) phone?: string;
  @ApiPropertyOptional({ example: 'parent@example.com' }) @IsOptional() @IsString() @MaxLength(255) email?: string;
  @ApiPropertyOptional({ enum: Language }) @IsOptional() @IsEnum(Language) language?: Language;
}

class VerifyOtpDto extends RequestOtpDto {
  @ApiProperty({ example: '123456' }) @Matches(/^\d{6}$/) code: string;
  @ApiPropertyOptional({ description: 'Used only when the account is created' })
  @IsOptional()
  @IsString()
  @Length(1, 100)
  name?: string;
}

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('otp/request')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  request(@Body() dto: RequestOtpDto) {
    return this.auth.requestOtp(dto);
  }

  @Post('otp/verify')
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  verify(@Body() dto: VerifyOtpDto) {
    return this.auth.verifyOtp(dto);
  }
}
