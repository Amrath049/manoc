import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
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
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';
import { AttributeDisplayType, ProductStatus } from '../../common/enums/domain.enums';

export class ProductImageInputDto {
  @ApiProperty()
  @IsUUID()
  fileAssetId!: string;

  @ApiPropertyOptional()
  @IsString()
  @MaxLength(200)
  @IsOptional()
  altText?: string;

  @ApiPropertyOptional({ default: false })
  @IsBoolean()
  @IsOptional()
  isPrimary?: boolean;

  @ApiPropertyOptional({ default: 0 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @IsOptional()
  sortOrder?: number;
}

export class ProductAttributeValueInputDto {
  @ApiProperty({ example: 'Black' })
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  value!: string;

  @ApiPropertyOptional()
  @IsOptional()
  metadata?: Record<string, unknown>;
}

export class ProductAttributeInputDto {
  @ApiProperty({ example: 'Colour' })
  @IsString()
  @MinLength(1)
  @MaxLength(60)
  name!: string;

  @ApiPropertyOptional({ enum: AttributeDisplayType, default: AttributeDisplayType.TEXT })
  @IsEnum(AttributeDisplayType)
  @IsOptional()
  displayType?: AttributeDisplayType;

  @ApiProperty({ type: [ProductAttributeValueInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductAttributeValueInputDto)
  values!: ProductAttributeValueInputDto[];
}

export class CreateProductDto {
  @ApiProperty({ example: 'Oversized Heavyweight Tee' })
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name!: string;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  slug?: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  description!: string;

  @ApiProperty({ example: 'MAN-OS' })
  @IsString()
  @MinLength(2)
  @MaxLength(24)
  skuPrefix!: string;

  @ApiProperty()
  @IsUUID()
  categoryId!: string;

  @ApiPropertyOptional({ enum: ProductStatus, default: ProductStatus.DRAFT })
  @IsEnum(ProductStatus)
  @IsOptional()
  status?: ProductStatus;

  @ApiProperty({ example: 549 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  basePrice!: number;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  hasVariants?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  isCustomizable?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  allowPredefinedDesigns?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsBoolean()
  @IsOptional()
  allowCustomerUploads?: boolean;

  @ApiPropertyOptional()
  @IsString()
  @MaxLength(40)
  @IsOptional()
  badge?: string;

  @ApiPropertyOptional()
  @IsOptional()
  specifications?: Record<string, unknown>;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  careInstructions?: string;

  @ApiPropertyOptional({ type: [ProductImageInputDto] })
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => ProductImageInputDto)
  @IsOptional()
  images?: ProductImageInputDto[];

  @ApiPropertyOptional({ type: [ProductAttributeInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProductAttributeInputDto)
  @IsOptional()
  attributes?: ProductAttributeInputDto[];
}

export class UpdateProductDto {
  @ApiPropertyOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  @IsOptional()
  name?: string;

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
  @MinLength(2)
  @MaxLength(24)
  @IsOptional()
  skuPrefix?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  categoryId?: string;

  @ApiPropertyOptional({ enum: ProductStatus })
  @IsEnum(ProductStatus)
  @IsOptional()
  status?: ProductStatus;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  basePrice?: number;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  hasVariants?: boolean;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  isCustomizable?: boolean;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  allowPredefinedDesigns?: boolean;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  allowCustomerUploads?: boolean;

  @ApiPropertyOptional()
  @IsString()
  @MaxLength(40)
  @IsOptional()
  badge?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  specifications?: Record<string, unknown> | null;

  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  careInstructions?: string | null;

  @ApiPropertyOptional({ type: [ProductImageInputDto] })
  @IsArray()
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => ProductImageInputDto)
  @IsOptional()
  images?: ProductImageInputDto[];
}

export class ProductQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsString()
  @IsOptional()
  category?: string;

  @ApiPropertyOptional()
  @IsUUID()
  @IsOptional()
  categoryId?: string;

  @ApiPropertyOptional({ enum: ProductStatus })
  @IsEnum(ProductStatus)
  @IsOptional()
  status?: ProductStatus;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  minPrice?: number;

  @ApiPropertyOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @IsOptional()
  maxPrice?: number;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  inStock?: boolean;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  isCustomizable?: boolean;

  @ApiPropertyOptional()
  @IsBoolean()
  @IsOptional()
  allowCustomerUploads?: boolean;
}
