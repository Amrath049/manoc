import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import {
  AdjustmentType,
  ConditionOperator,
  PricingConditionType,
  PricingScope,
} from '../../common/enums/domain.enums';

export class CalculatePlacementDto {
  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  designId?: string;

  @ApiProperty()
  @IsUUID()
  printZoneId!: string;

  @ApiProperty()
  @IsUUID()
  printSizeId!: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  printProfileId?: string;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  posX?: number;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  posY?: number;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  width?: number;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  height?: number;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  rotation?: number;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  scale?: number;
}

export class CalculatePricingDto {
  @ApiProperty()
  @IsUUID()
  productId!: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  variantId?: string;

  @ApiProperty({ default: 1, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity: number = 1;

  @ApiPropertyOptional({ type: [CalculatePlacementDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CalculatePlacementDto)
  @IsOptional()
  placements?: CalculatePlacementDto[];

  @ApiPropertyOptional({ enum: ['PREDEFINED_DESIGN', 'CUSTOMER_UPLOAD'], default: 'PREDEFINED_DESIGN' })
  @IsString()
  @IsOptional()
  mode?: 'PREDEFINED_DESIGN' | 'CUSTOMER_UPLOAD';

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  validateCompatibility?: boolean;
}

export class PricingConditionInputDto {
  @ApiProperty({ enum: PricingConditionType })
  @IsEnum(PricingConditionType)
  conditionType!: PricingConditionType;

  @ApiPropertyOptional({ enum: ConditionOperator, default: ConditionOperator.EQ })
  @IsEnum(ConditionOperator)
  @IsOptional()
  operator?: ConditionOperator;

  @ApiProperty()
  value!: Record<string, unknown>;
}

export class CreatePricingRuleDto {
  @ApiProperty({ example: 'A3 Large Print Surcharge' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  productId?: string | null;

  @ApiPropertyOptional({ enum: PricingScope, default: PricingScope.GLOBAL })
  @IsEnum(PricingScope)
  @IsOptional()
  scope?: PricingScope;

  @ApiPropertyOptional({ default: 100 })
  @Type(() => Number)
  @IsInt()
  @IsOptional()
  priority?: number;

  @ApiProperty({ enum: AdjustmentType })
  @IsEnum(AdjustmentType)
  adjustmentType!: AdjustmentType;

  @ApiProperty({ example: 120 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  adjustmentValue!: number;

  @ApiPropertyOptional({ default: false })
  @IsBoolean()
  @IsOptional()
  isDiscount?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsDateString()
  @IsOptional()
  startsAt?: string | null;

  @ApiPropertyOptional()
  @IsDateString()
  @IsOptional()
  endsAt?: string | null;

  @ApiPropertyOptional({ type: [PricingConditionInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PricingConditionInputDto)
  @IsOptional()
  conditions?: PricingConditionInputDto[];
}

export class UpdatePricingRuleDto {
  @ApiPropertyOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  @IsOptional()
  name?: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  description?: string | null;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  productId?: string | null;

  @ApiPropertyOptional({ enum: PricingScope })
  @IsEnum(PricingScope)
  @IsOptional()
  scope?: PricingScope;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsInt()
  @IsOptional()
  priority?: number;

  @ApiPropertyOptional({ enum: AdjustmentType })
  @IsEnum(AdjustmentType)
  @IsOptional()
  adjustmentType?: AdjustmentType;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  adjustmentValue?: number;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  isDiscount?: boolean;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @ApiPropertyOptional({ type: [PricingConditionInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => PricingConditionInputDto)
  @IsOptional()
  conditions?: PricingConditionInputDto[];
}

export class CreateBulkTierDto {
  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  productId?: string | null;

  @ApiProperty({ example: 25 })
  @Type(() => Number)
  @IsInt()
  @Min(2)
  minQuantity!: number;

  @ApiPropertyOptional({ example: 49 })
  @Type(() => Number)
  @IsInt()
  @Min(2)
  @IsOptional()
  maxQuantity?: number | null;

  @ApiPropertyOptional({ enum: AdjustmentType, default: AdjustmentType.PERCENTAGE })
  @IsEnum(AdjustmentType)
  @IsOptional()
  discountType?: AdjustmentType;

  @ApiProperty({ example: 8 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  discountValue!: number;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}

export class UpdateBulkTierDto {
  @ApiPropertyOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2)
  @IsOptional()
  minQuantity?: number;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2)
  @IsOptional()
  maxQuantity?: number | null;

  @ApiPropertyOptional({ enum: AdjustmentType })
  @IsEnum(AdjustmentType)
  @IsOptional()
  discountType?: AdjustmentType;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  discountValue?: number;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
