import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class BoundaryGeoJsonDto {
  @ApiProperty({ enum: ['Polygon'], default: 'Polygon' })
  @IsIn(['Polygon'])
  type!: 'Polygon';

  @ApiProperty({
    description: 'GeoJSON Polygon coordinate rings in [longitude, latitude] order',
    example: [[[74.74, 13.34], [74.76, 13.34], [74.76, 13.36], [74.74, 13.36], [74.74, 13.34]]],
  })
  @IsArray()
  @ArrayMinSize(1)
  coordinates!: number[][][];
}

export class DeliveryLocationChargeDto {
  @ApiProperty({ example: 'Handling Charge' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name!: string;

  @ApiProperty({ example: 10 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100000)
  amount!: number;

  @ApiPropertyOptional({ example: 'Standard packaging and handling fee' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class CreateDeliveryLocationDto {
  @ApiProperty({ example: 'Brahmavara' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional({ example: 'Brahmavara town and surrounding 5km radius' })
  @IsOptional()
  @IsString()
  @MaxLength(400)
  description?: string;

  @ApiProperty({ type: BoundaryGeoJsonDto })
  @ValidateNested()
  @Type(() => BoundaryGeoJsonDto)
  boundaryGeoJson!: BoundaryGeoJsonDto;

  @ApiProperty({ example: 40 })
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100000)
  defaultDeliveryCharge!: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ type: [DeliveryLocationChargeDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DeliveryLocationChargeDto)
  charges?: DeliveryLocationChargeDto[];
}

export class UpdateDeliveryLocationDto extends PartialType(CreateDeliveryLocationDto) {}

export class ToggleDeliveryLocationStatusDto {
  @ApiProperty()
  @IsBoolean()
  isActive!: boolean;
}

export class ValidateBoundaryDto {
  @ApiProperty({ type: BoundaryGeoJsonDto })
  @ValidateNested()
  @Type(() => BoundaryGeoJsonDto)
  boundaryGeoJson!: BoundaryGeoJsonDto;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  excludeId?: string;
}

export class CheckDeliveryLocationDto {
  @ApiProperty({ example: 13.4314 })
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude!: number;

  @ApiProperty({ example: 74.7459 })
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude!: number;
}
