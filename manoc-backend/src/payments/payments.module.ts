import { Module } from '@nestjs/common';
import { SettingsModule } from '../settings/settings.module';
import { PaymentsService } from './payments.service';
import { ManualCodProvider } from './providers/manual-cod.provider';

@Module({
  imports: [SettingsModule],
  providers: [ManualCodProvider, PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
