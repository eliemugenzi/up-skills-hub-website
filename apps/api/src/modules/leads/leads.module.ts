import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ContentModule } from '../content/content.module';
import { AdminInboxController } from './admin-inbox.controller';
import { InboxMessage } from './inbox-message.entity';
import { InboxNote } from './inbox-note.entity';
import { InboxService } from './inbox.service';
import { LeadsController } from './leads.controller';

/** Contact messages and service requests (FR-CNT-02, FR-SRV-02) and the AD10 Inbox (FR-ADM-07). */
@Module({
  imports: [TypeOrmModule.forFeature([InboxMessage, InboxNote]), ContentModule],
  controllers: [LeadsController, AdminInboxController],
  providers: [InboxService],
})
export class LeadsModule {}
