import { IsObject, IsOptional } from 'class-validator';

export class UpdateAdminSettingsDto {
  @IsOptional()
  @IsObject()
  general?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  shipping?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  cod?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  contact_details?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  tax?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  notifications?: Record<string, unknown>;

  @IsOptional()
  @IsObject()
  homepage_banner?: Record<string, unknown>;
}
