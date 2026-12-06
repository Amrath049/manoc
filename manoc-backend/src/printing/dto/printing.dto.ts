import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsNumber, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';
import { MeasurementUnit, PrintingMethod, PrintSide } from '../../common/enums/domain.enums';

export class CreatePrintProfileDto {
  @ApiProperty({ example: 'DTF — Heavy Cotton' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @ApiPropertyOptional({ enum: PrintingMethod, default: PrintingMethod.DTF })
  @IsEnum(PrintingMethod)
  @IsOptional()
  printingMethod?: PrintingMethod;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class UpdatePrintProfileDto {
  @ApiPropertyOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({ enum: PrintingMethod })
  @IsEnum(PrintingMethod)
  @IsOptional()
  printingMethod?: PrintingMethod;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class CreatePrintZoneDto {
  @ApiProperty({ example: 'Left Thigh' })
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  name!: string;

  @ApiPropertyOptional({ enum: PrintSide, default: PrintSide.FRONT })
  @IsEnum(PrintSide)
  @IsOptional()
  side?: PrintSide;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;
}

export class UpdatePrintZoneDto {
  @ApiPropertyOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  @IsOptional()
  name?: string;

  @ApiPropertyOptional({ enum: PrintSide })
  @IsEnum(PrintSide)
  @IsOptional()
  side?: PrintSide;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;
}

export class CreatePrintSizeDto {
  @ApiProperty({ example: 'A4 · 21 × 29.7 cm' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @ApiProperty({ example: 21 })
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  width!: number;

  @ApiProperty({ example: 29.7 })
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  height!: number;

  @ApiPropertyOptional({ enum: MeasurementUnit, default: MeasurementUnit.CM })
  @IsEnum(MeasurementUnit)
  @IsOptional()
  unit?: MeasurementUnit;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class UpdatePrintSizeDto {
  @ApiPropertyOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  @IsOptional()
  name?: string;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  @IsOptional()
  width?: number;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  @IsOptional()
  height?: number;

  @ApiPropertyOptional({ enum: MeasurementUnit })
  @IsEnum(MeasurementUnit)
  @IsOptional()
  unit?: MeasurementUnit;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
