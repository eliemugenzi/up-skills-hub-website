import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminSettingsFeesController } from './admin-settings-fees.controller';
import { AdminMaintenanceController, SiteStatusController } from './maintenance.controller';
import { MarketplaceSettings } from './marketplace-settings.entity';
import { SettingsService } from './settings.service';

/** Admin settings stored in the database: the fee rules and maintenance mode (AD11). */
@Module({
  imports: [TypeOrmModule.forFeature([MarketplaceSettings])],
  controllers: [AdminSettingsFeesController, SiteStatusController, AdminMaintenanceController],
  providers: [SettingsService],
  exports: [SettingsService],
})
export class SettingsModule {}
