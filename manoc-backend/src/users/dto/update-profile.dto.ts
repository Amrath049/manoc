import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional, IsString, Matches, MinLength } from 'class-validator';

export class UpdateProfileDto {
  @ApiPropertyOptional({ minLength: 2 })
  @IsString()
  @MinLength(2)
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({ example: '9876543210' })
  @IsString()
  @Matches(/^(?:\+?91)?[6-9]\d{9}$/, {
    message: 'Enter a valid 10-digit Indian mobile number',
  })
  @IsOptional()
  phone?: string;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  newsletterOptIn?: boolean;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  updatesOptIn?: boolean;
}
