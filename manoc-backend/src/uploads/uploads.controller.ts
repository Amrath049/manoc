import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  Res,
  StreamableFile,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { AuthenticatedUser } from '../common/interfaces/authenticated-user.interface';
import { ConfirmUploadDto } from './dto/confirm-upload.dto';
import { PresignUploadDto } from './dto/presign-upload.dto';
import { UploadsService } from './uploads.service';

@ApiTags('Uploads')
@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @ApiBearerAuth()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('presign')
  @ApiOperation({ summary: 'Request a presigned upload URL (Cloudflare R2 or local dev fallback)' })
  async presign(@CurrentUser() user: AuthenticatedUser, @Body() dto: PresignUploadDto) {
    const data = await this.uploadsService.presign(user, dto);
    return { data, message: 'Upload URL generated' };
  }

  @ApiBearerAuth()
  @Post('confirm')
  @ApiOperation({ summary: 'Confirm uploaded file exists in storage and mark asset ready' })
  async confirm(@CurrentUser() user: AuthenticatedUser, @Body() dto: ConfirmUploadDto) {
    const data = await this.uploadsService.confirm(user, dto);
    return { data, message: 'Upload confirmed' };
  }

  @ApiBearerAuth()
  @Get(':assetId/signed-url')
  @ApiOperation({ summary: 'Get authorized signed URL for a file asset' })
  async signedUrl(
    @CurrentUser() user: AuthenticatedUser,
    @Param('assetId', ParseUUIDPipe) assetId: string,
  ) {
    const data = await this.uploadsService.getSignedUrl(user, assetId);
    return { data, message: 'Signed URL generated' };
  }

  @ApiBearerAuth()
  @Put('local/:assetId')
  @ApiOperation({ summary: 'Development-only local upload target when R2 is not configured' })
  async uploadLocal(
    @CurrentUser() user: AuthenticatedUser,
    @Param('assetId', ParseUUIDPipe) assetId: string,
    @Req() req: Request,
  ) {
    const chunks: Buffer[] = [];
    if (Buffer.isBuffer(req.body)) {
      chunks.push(req.body);
    } else {
      await new Promise<void>((resolve, reject) => {
        req.on('data', (chunk: Buffer) => chunks.push(chunk));
        req.on('end', () => resolve());
        req.on('error', reject);
      });
    }
    await this.uploadsService.saveLocalDevUpload(user, assetId, Buffer.concat(chunks));
    return { data: { uploaded: true }, message: 'Local dev file stored' };
  }

  @Public()
  @Get('local/:assetId')
  @ApiOperation({ summary: 'Development-only local asset reader when R2 is not configured' })
  async readLocal(
    @Param('assetId', ParseUUIDPipe) assetId: string,
    @Res({ passthrough: true }) res: Response,
  ) {
    const file = await this.uploadsService.readLocalDevUpload(assetId);
    res.setHeader('Content-Type', file.mimeType);
    return new StreamableFile(file.buffer);
  }
}
