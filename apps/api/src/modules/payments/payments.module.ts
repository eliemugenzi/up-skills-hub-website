import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SettingsModule } from '../settings/settings.module';
import { Task } from '../tasks/task.entity';
import { AdminPaymentsService } from './admin-payments.service';
import { Payment } from './payment.entity';
import { PaymentEvent } from './payment-event.entity';
import { PAYMENT_PROVIDER } from './payment-provider';
import {
  AdminPaymentsController,
  EmployerPaymentsController,
  PaymentWebhooksController,
} from './payments.controller';
import { PaymentsService } from './payments.service';
import { SimulatedProvider } from './simulated.provider';

/**
 * Posting-fee payments (FR-PST-03, FR-ADM-05). The provider is simulated in
 * every environment (PR 3 decision); a real one replaces PAYMENT_PROVIDER.
 */
@Module({
  imports: [TypeOrmModule.forFeature([Payment, PaymentEvent, Task]), SettingsModule],
  controllers: [EmployerPaymentsController, PaymentWebhooksController, AdminPaymentsController],
  providers: [
    PaymentsService,
    AdminPaymentsService,
    SimulatedProvider,
    { provide: PAYMENT_PROVIDER, useExisting: SimulatedProvider },
  ],
  exports: [PaymentsService],
})
export class PaymentsModule {}
