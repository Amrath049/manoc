import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  ArtworkReviewStatus,
  EnquiryStatus,
  EnquiryType,
} from '../../common/enums/domain.enums';

export class CreateEnquiryArtworkDto {
  @IsUUID()
  originalFileAssetId!: string;

  @IsOptional()
  @IsUUID()
  previewFileAssetId?: string;
}

export class CreateEnquiryPlacementDto {
  @IsUUID()
  artworkFileAssetId!: string;

  @IsUUID()
  printZoneId!: string;

  @IsUUID()
  printSizeId!: string;

  @IsOptional()
  @IsUUID()
  printProfileId?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  posX?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  posY?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  width?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  height?: number;

  @IsOptional()
  @IsNumber()
  @Min(-360)
  @Max(360)
  rotation?: number;

  @IsOptional()
  @IsNumber()
  @Min(0.1)
  @Max(3)
  scale?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(20)
  layerOrder?: number;
}

export class CreateEnquiryItemDto {
  @IsOptional()
  @IsUUID()
  productId?: string;

  @IsOptional()
  @IsUUID()
  variantId?: string;

  @IsInt()
  @Min(1)
  @Max(100000)
  quantity!: number;

  @IsOptional()
  @IsObject()
  requestedDetails?: Record<string, unknown>;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => CreateEnquiryPlacementDto)
  placements?: CreateEnquiryPlacementDto[];
}

export class CreateEnquiryDto {
  @IsEnum(EnquiryType)
  enquiryType!: EnquiryType;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  contactName!: string;

  @IsEmail()
  contactEmail!: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  contactPhone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  customerNotes?: string;

  @IsOptional()
  @IsBoolean()
  rightsConfirmed?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  initialMessage?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => CreateEnquiryArtworkDto)
  artworkAssets?: CreateEnquiryArtworkDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => CreateEnquiryItemDto)
  items?: CreateEnquiryItemDto[];
}

export class CustomerEnquiryQueryDto {
  @IsOptional()
  @IsEnum(EnquiryStatus)
  status?: EnquiryStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 20;
}

export class AdminEnquiryQueryDto extends CustomerEnquiryQueryDto {
  @IsOptional()
  @IsEnum(EnquiryType)
  enquiryType?: EnquiryType;

  @IsOptional()
  @IsUUID()
  assignedAdminId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class UpdateEnquiryStatusDto {
  @IsEnum(EnquiryStatus)
  status!: EnquiryStatus;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  adminNotes?: string;
}

export class AssignEnquiryDto {
  @ValidateIf((_, value) => value !== null)
  @IsUUID()
  assignedAdminId!: string | null;
}

export class ReviewArtworkDto {
  @IsEnum(ArtworkReviewStatus)
  reviewStatus!: ArtworkReviewStatus;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  reviewNotes?: string;
}
