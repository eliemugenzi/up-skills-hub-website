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
  type RawBodyRequest,
  Req,
} from '@nestjs/common';
import { ApiOkResponse, ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  adminPaymentListQuerySchema,
  adminPaymentListResponseSchema,
  adminPaymentSchema,
  ErrorCode,
  paymentResponseSchema,
  paymentSchema,
  receiptResponseSchema,
  refundPaymentSchema,
  Role,
  simulatedAnswerSchema,
  startPaymentSchema,
} from '@up-skills-hub/shared';
import { type Request } from 'express';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { z } from 'zod';
import { type AuthUser, CurrentUser, Public, Roles } from '../../common/decorators/auth.decorators';
import { ApiException } from '../../common/exceptions/api.exception';
import { AdminPaymentsService } from './admin-payments.service';
import { PaymentsService } from './payments.service';

class StartPaymentDto extends createZodDto(startPaymentSchema) {}
class SimulatedAnswerDto extends createZodDto(simulatedAnswerSchema) {}
class PaymentResponseDto extends createZodDto(paymentResponseSchema) {}
class StartedPaymentResponseDto extends createZodDto(
  z.object({ payment: paymentSchema, checkoutUrl: z.string().nullable() }),
) {}
class CheckoutResponseDto extends createZodDto(
  z.object({ payment: paymentSchema, task: z.object({ id: z.uuid(), title: z.string() }) }),
) {}
class ReceiptResponseDto extends createZodDto(receiptResponseSchema) {}
class AdminPaymentListQueryDto extends createZodDto(adminPaymentListQuerySchema) {}
class AdminPaymentListResponseDto extends createZodDto(adminPaymentListResponseSchema) {}
class AdminPaymentResponseDto extends createZodDto(z.object({ payment: adminPaymentSchema })) {}
class RefundPaymentDto extends createZodDto(refundPaymentSchema) {}

/** M6 Pay fee and M7 (FR-PST-03, FR-EMP-04), for the task's employer. */
@ApiTags('employer')
@Roles(Role.EMPLOYER)
@Controller('employer')
export class EmployerPaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('tasks/:id/payments')
  @ZodResponse({ status: 201, type: StartedPaymentResponseDto })
  async start(
    @Param('id', ParseUUIDPipe) taskId: string,
    @Body() body: StartPaymentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.payments.start(user.id, taskId, body);
  }

  @Get('payments/:id')
  @ZodResponse({ status: 200, type: PaymentResponseDto })
  async get(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return { payment: await this.payments.ownPayment(user.id, id) };
  }

  @Post('payments/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: PaymentResponseDto })
  async cancel(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return { payment: await this.payments.cancel(user.id, id) };
  }

  /** The simulated phone prompt or checkout page's answer (no provider exists). */
  @Post('payments/:id/simulate')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: PaymentResponseDto })
  async simulate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SimulatedAnswerDto,
    @CurrentUser() user: AuthUser,
  ) {
    return { payment: await this.payments.simulate(user.id, id, body.answer) };
  }

  @Get('checkout/:ref')
  @ZodResponse({ status: 200, type: CheckoutResponseDto })
  async checkout(@Param('ref') ref: string, @CurrentUser() user: AuthUser) {
    return this.payments.checkout(user.id, ref);
  }

  @Get('payments/:id/receipt')
  @ZodResponse({ status: 200, type: ReceiptResponseDto })
  async receipt(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser) {
    return { receipt: await this.payments.receipt(user.id, id) };
  }
}

/** Provider webhooks: verified by signature, applied once (CLAUDE.md). */
@ApiTags('payments')
@Public()
@Controller('payments/webhooks')
export class PaymentWebhooksController {
  constructor(private readonly payments: PaymentsService) {}

  @Post('simulated')
  @HttpCode(HttpStatus.OK)
  @ApiOkResponse({ description: 'Received.' })
  async simulated(@Req() req: RawBodyRequest<Request>) {
    const raw = req.rawBody?.toString('utf8') ?? '';
    const signature = req.header('x-signature') ?? undefined;
    if (!(await this.payments.receiveWebhook(raw, signature))) {
      throw new ApiException(HttpStatus.UNAUTHORIZED, ErrorCode.UNAUTHORIZED, 'Invalid signature.');
    }
    return { received: true };
  }
}

/** AD6 Payments (FR-ADM-05). */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin/payments')
export class AdminPaymentsController {
  constructor(private readonly payments: AdminPaymentsService) {}

  @Get()
  @ZodResponse({ status: 200, type: AdminPaymentListResponseDto })
  async list(@Query() query: AdminPaymentListQueryDto) {
    return this.payments.list(query);
  }

  @Get('export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="payments.csv"')
  @Header('Cache-Control', 'no-store')
  @ApiProduces('text/csv')
  @ApiOkResponse({ description: 'CSV file', schema: { type: 'string' } })
  async export(@Query() query: AdminPaymentListQueryDto) {
    return this.payments.csv(query);
  }

  @Post(':id/refund')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: AdminPaymentResponseDto })
  async refund(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: RefundPaymentDto,
    @CurrentUser() user: AuthUser,
  ) {
    return { payment: await this.payments.refund(user.id, id, body) };
  }
}
