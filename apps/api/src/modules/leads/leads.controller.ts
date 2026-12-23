import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import { AuthThrottle } from '../../common/decorators/auth-throttle.decorator';
import { Public } from '../../common/decorators/auth.decorators';
import { OkResponseDto } from '../auth/auth.dto';
import { InboxService } from './inbox.service';
import { ContactMessageDto, ServiceRequestDto } from './leads.dto';

/**
 * The public site's Contact (FR-CNT-02) and Request Service (FR-SRV-02)
 * forms. Rate-limited like the other public forms; the web app drops
 * honeypot-filled submissions before they get here.
 */
@ApiTags('leads')
@Controller()
export class LeadsController {
  constructor(private readonly inbox: InboxService) {}

  @Public()
  @AuthThrottle()
  @Post('contact-messages')
  @HttpCode(HttpStatus.CREATED)
  @ZodResponse({ status: 201, type: OkResponseDto })
  async contact(@Body() body: ContactMessageDto) {
    await this.inbox.submitContact(body);
    return { ok: true as const };
  }

  @Public()
  @AuthThrottle()
  @Post('service-requests')
  @HttpCode(HttpStatus.CREATED)
  @ZodResponse({ status: 201, type: OkResponseDto })
  async serviceRequest(@Body() body: ServiceRequestDto) {
    await this.inbox.submitServiceRequest(body);
    return { ok: true as const };
  }
}
