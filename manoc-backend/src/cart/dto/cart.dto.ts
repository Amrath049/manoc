import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class CartPlacementInputDto {
  @ApiProperty()
  @IsUUID()
  designId!: string;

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

  @ApiPropertyOptional({ default: 50 })
  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  posX?: number;

  @ApiPropertyOptional({ default: 50 })
  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  posY?: number;

  @ApiPropertyOptional({ default: 100 })
  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  width?: number;

  @ApiPropertyOptional({ default: 100 })
  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  height?: number;

  @ApiPropertyOptional({ default: 0 })
  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  rotation?: number;

  @ApiPropertyOptional({ default: 1 })
  @Type(() => Number)
  @IsNumber()
  @IsOptional()
  scale?: number;
}

export class AddCartItemDto {
  @ApiProperty()
  @IsUUID()
  productId!: string;

  @ApiProperty()
  @IsUUID()
  variantId!: string;

  @ApiProperty({ minimum: 1, maximum: 500, default: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  quantity: number = 1;

  @ApiPropertyOptional({ type: [CartPlacementInputDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CartPlacementInputDto)
  @IsOptional()
  placements?: CartPlacementInputDto[];
}

export class UpdateCartItemDto {
  @ApiProperty({ minimum: 1, maximum: 500 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  quantity!: number;
}

export class SyncCartDto {
  @ApiProperty({ type: [AddCartItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AddCartItemDto)
  items!: AddCartItemDto[];
}
