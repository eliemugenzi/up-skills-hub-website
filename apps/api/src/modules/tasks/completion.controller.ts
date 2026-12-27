import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  completeTaskSchema,
  confirmPaymentResponseSchema,
  employerPaymentsQuerySchema,
  employerPaymentsResponseSchema,
  Role,
  taskCompletionResponseSchema,
} from '@up-skills-hub/shared';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { CompletionService } from './completion.service';

class CompleteTaskDto extends createZodDto(completeTaskSchema) {}
class TaskCompletionResponseDto extends createZodDto(taskCompletionResponseSchema) {}
class EmployerPaymentsQueryDto extends createZodDto(employerPaymentsQuerySchema) {}
class EmployerPaymentsResponseDto extends createZodDto(employerPaymentsResponseSchema) {}
class ConfirmPaymentResponseDto extends createZodDto(confirmPaymentResponseSchema) {}

/** E5 Complete a task (FR-HIR-04) and E6 Payments (FR-EMP-04). */
@ApiTags('employer')
@Roles(Role.EMPLOYER)
@Controller('employer')
export class EmployerCompletionController {
  constructor(private readonly completion: CompletionService) {}

  @Get('tasks/:id/completion')
  @ZodResponse({ status: 200, type: TaskCompletionResponseDto })
  async get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return { completion: await this.completion.completion(user.id, id) };
  }

  @Post('tasks/:id/complete')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: TaskCompletionResponseDto })
  async complete(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: CompleteTaskDto,
    @CurrentUser() user: AuthUser,
  ) {
    return { completion: await this.completion.complete(user.id, id, body) };
  }

  /** Posting fees and direct payments to trainees, for a period. */
  @Get('payment-history')
  @ZodResponse({ status: 200, type: EmployerPaymentsResponseDto })
  async payments(@Query() query: EmployerPaymentsQueryDto, @CurrentUser() user: AuthUser) {
    return this.completion.payments(user.id, query);
  }

  @Get('payment-history/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="payments.csv"')
  @Header('Cache-Control', 'no-store')
  @ApiProduces('text/csv')
  @ApiOkResponse({ description: 'CSV file', schema: { type: 'string' } })
  async export(@Query() query: EmployerPaymentsQueryDto, @CurrentUser() user: AuthUser) {
    return this.completion.paymentsCsv(user.id, query);
  }
}

/** T3: the trainee confirms the employer's direct payment arrived (FR-HIR-04). */
@ApiTags('trainee')
@Roles(Role.TRAINEE)
@Controller('trainee')
export class TraineeCompletionController {
  constructor(private readonly completion: CompletionService) {}

  @Post('jobs/:id/payment-received')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: ConfirmPaymentResponseDto })
  async confirm(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return { confirmedAt: await this.completion.confirmPayment(user.id, id) };
  }
}
