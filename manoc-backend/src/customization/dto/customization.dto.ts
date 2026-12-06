import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { MeasurementUnit } from '../../common/enums/domain.enums';

export class ProductPrintZoneInputDto {
  @ApiProperty()
  @IsUUID()
  printZoneId!: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  printProfileId?: string | null;

  @ApiProperty({ default: true })
  @IsBoolean()
  isEnabled!: boolean;

  @ApiProperty({ example: 280 })
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  printableWidth!: number;

  @ApiProperty({ example: 350 })
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  printableHeight!: number;

  @ApiPropertyOptional({ enum: MeasurementUnit, default: MeasurementUnit.MM })
  @IsEnum(MeasurementUnit)
  @IsOptional()
  unit?: MeasurementUnit;

  @ApiPropertyOptional()
  @IsOptional()
  coordinateConfig?: Record<string, unknown>;
}

export class ProductPrintSizeInputDto {
  @ApiProperty()
  @IsUUID()
  printSizeId!: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  printZoneId?: string | null;

  @ApiProperty({ default: true })
  @IsBoolean()
  isEnabled!: boolean;
}

export class UpsertProductCustomizationDto {
  @ApiProperty({ default: true })
  @IsBoolean()
  isEnabled!: boolean;

  @ApiProperty({ default: true })
  @IsBoolean()
  allowPredefinedDesigns!: boolean;

  @ApiProperty({ default: true })
  @IsBoolean()
  allowCustomerUploads!: boolean;

  @ApiProperty({ default: 2, minimum: 1, maximum: 10 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(10)
  maxDesignsPerProduct!: number;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  defaultPrintProfileId?: string | null;

  @ApiPropertyOptional({ type: [ProductPrintZoneInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductPrintZoneInputDto)
  @IsOptional()
  printZones?: ProductPrintZoneInputDto[];

  @ApiPropertyOptional({ type: [ProductPrintSizeInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductPrintSizeInputDto)
  @IsOptional()
  printSizes?: ProductPrintSizeInputDto[];

  @ApiPropertyOptional({ type: [String] })
  @IsArray()
  @IsUUID(undefined, { each: true })
  @IsOptional()
  compatibleDesignIds?: string[];
}
