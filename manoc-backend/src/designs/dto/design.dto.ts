import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { DesignStatus } from '../../common/enums/domain.enums';

export class CreateDesignDto {
  @ApiProperty({ example: 'Coastal Lines' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  slug?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  story?: string;

  @ApiProperty({ example: 'Abstract' })
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  category!: string;

  @ApiProperty()
  @IsUUID()
  fileAssetId!: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  previewAssetId?: string;

  @ApiPropertyOptional({ enum: DesignStatus, default: DesignStatus.DRAFT })
  @IsEnum(DesignStatus)
  @IsOptional()
  status?: DesignStatus;

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsUUID(undefined, { each: true })
  @IsOptional()
  compatibleProductIds?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsUUID(undefined, { each: true })
  @IsOptional()
  compatibleZoneIds?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsUUID(undefined, { each: true })
  @IsOptional()
  compatibleSizeIds?: string[];
}

export class UpdateDesignDto {
  @ApiPropertyOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  @IsOptional()
  name?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  slug?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string | null;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  story?: string | null;

  @ApiPropertyOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  @IsOptional()
  category?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  fileAssetId?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  previewAssetId?: string | null;

  @ApiPropertyOptional({ enum: DesignStatus })
  @IsEnum(DesignStatus)
  @IsOptional()
  status?: DesignStatus;

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsUUID(undefined, { each: true })
  @IsOptional()
  compatibleProductIds?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsUUID(undefined, { each: true })
  @IsOptional()
  compatibleZoneIds?: string[];

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsUUID(undefined, { each: true })
  @IsOptional()
  compatibleSizeIds?: string[];
}

export class DesignQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  category?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  productId?: string;

  @ApiPropertyOptional({ enum: DesignStatus })
  @IsEnum(DesignStatus)
  @IsOptional()
  status?: DesignStatus;
}
