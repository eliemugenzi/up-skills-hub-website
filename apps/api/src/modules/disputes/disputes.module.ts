import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MessagesModule } from '../messages/messages.module';
import { AdminReviewsService } from './admin-reviews.service';
import { Dispute } from './dispute.entity';
import { AdminDisputesController, DisputesController } from './disputes.controller';
import { DisputesService } from './disputes.service';

/** FR-HIR-07 disputes and FR-ADM-06 review moderation (AD14). */
@Module({
  imports: [TypeOrmModule.forFeature([Dispute]), MessagesModule],
  controllers: [DisputesController, AdminDisputesController],
  providers: [DisputesService, AdminReviewsService],
})
export class DisputesModule {}
