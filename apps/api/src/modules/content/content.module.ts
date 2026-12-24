import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminContentController } from './admin-content.controller';
import { ContentController } from './content.controller';
import { ContentService } from './content.service';
import { Partner } from './partner.entity';
import { SiteService } from './service.entity';

/** Site content admins edit: services and partners (AD13, FR-ADM-08). */
@Module({
  imports: [TypeOrmModule.forFeature([SiteService, Partner])],
  controllers: [ContentController, AdminContentController],
  providers: [ContentService],
  exports: [ContentService],
})
export class ContentModule {}
