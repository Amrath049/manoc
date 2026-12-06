import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsInt, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';
import { FileCategory } from '../../common/enums/domain.enums';

export class PresignUploadDto {
  @ApiProperty({ enum: FileCategory })
  @IsEnum(FileCategory)
  category!: FileCategory;

  @ApiProperty({ example: 'classic-tee-front.png' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  originalFilename!: string;

  @ApiProperty({ example: 'image/png' })
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  mimeType!: string;

  @ApiProperty({ example: 245760, minimum: 1, maximum: 15728640 })
  @IsInt()
  @Min(1)
  @Max(15 * 1024 * 1024)
  size!: number;
}
