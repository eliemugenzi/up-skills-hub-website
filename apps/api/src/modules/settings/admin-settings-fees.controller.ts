import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { marketplaceFeesResponseSchema, marketplaceFeesSchema, Role } from '@up-skills-hub/shared';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { SettingsService } from './settings.service';

class MarketplaceFeesDto extends createZodDto(marketplaceFeesSchema) {}
class MarketplaceFeesResponseDto extends createZodDto(marketplaceFeesResponseSchema) {}

/** AD11 Fees (FR-ADM-05): the posting fee rules and their change history. */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin/settings/fees')
export class AdminSettingsFeesController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  @ZodResponse({ status: 200, type: MarketplaceFeesResponseDto })
  async get() {
    return this.settings.feesWithHistory();
  }

  @Put()
  @ZodResponse({ status: 200, type: MarketplaceFeesResponseDto })
  async update(@Body() body: MarketplaceFeesDto, @CurrentUser() user: AuthUser) {
    return this.settings.updateFees(user.id, body);
  }
}
