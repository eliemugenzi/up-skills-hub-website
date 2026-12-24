import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminContentController } from './admin-content.controller';
import { ContentController } from './content.controller';
import { ContentService } from './content.service';
import { Partner } from './partner.entity';
import { SiteService } from './service.entity';
import { AdminSiteContentController, SiteContentController } from './site-content.controller';
import { SiteContentService } from './site-content.service';
import { SiteSectionRow } from './site-section.entity';
import { TeamMember } from './team-member.entity';
import { AdminStoriesController, StoriesController } from './stories.controller';
import { StoriesService } from './stories.service';
import { Story } from './story.entity';
import { SuccessProjectRow } from './success-project.entity';

/** Site content admins edit: services and partners (AD13), sections and team (AD9), success stories (AD12). */
@Module({
  imports: [
    TypeOrmModule.forFeature([
      SiteService,
      Partner,
      SiteSectionRow,
      TeamMember,
      Story,
      SuccessProjectRow,
    ]),
  ],
  controllers: [
    ContentController,
    AdminContentController,
    SiteContentController,
    AdminSiteContentController,
    StoriesController,
    AdminStoriesController,
  ],
  providers: [ContentService, SiteContentService, StoriesService],
  exports: [ContentService],
})
export class ContentModule {}
