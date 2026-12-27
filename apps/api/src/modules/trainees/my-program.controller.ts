import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  adminEnrolmentProgressResponseSchema,
  enrolmentProgressSchema,
  myProgramQuerySchema,
  myProgramsResponseSchema,
  recordFeePaymentSchema,
  Role,
} from '@up-skills-hub/shared';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { type AuthUser, CurrentUser, Roles } from '../../common/decorators/auth.decorators';
import { MyProgramService } from './my-program.service';

class MyProgramQueryDto extends createZodDto(myProgramQuerySchema) {}
class MyProgramsResponseDto extends createZodDto(myProgramsResponseSchema) {}
class EnrolmentProgressDto extends createZodDto(enrolmentProgressSchema) {}
class RecordFeePaymentDto extends createZodDto(recordFeePaymentSchema) {}
class AdminEnrolmentProgressResponseDto extends createZodDto(
  adminEnrolmentProgressResponseSchema,
) {}

/** T7 My program (FR-TRN-01): the signed-in trainee's or intern's training programs. */
@ApiTags('trainee')
@Roles(Role.TRAINEE)
@Controller('trainee/program')
export class MyProgramController {
  constructor(private readonly myProgram: MyProgramService) {}

  @Get()
  @ZodResponse({ status: 200, type: MyProgramsResponseDto })
  async get(@CurrentUser() user: AuthUser, @Query() query: MyProgramQueryDto) {
    return this.myProgram.forTrainee(user.id, query.enrolment);
  }
}

/** Staff side of T7: start date, schedule, topics and monthly fees per enrolment. */
@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin/trainees/:id/enrolments/:enrolmentId')
export class AdminEnrolmentProgressController {
  constructor(private readonly myProgram: MyProgramService) {}

  @Get('progress')
  @ZodResponse({ status: 200, type: AdminEnrolmentProgressResponseDto })
  async progress(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('enrolmentId', ParseUUIDPipe) enrolmentId: string,
  ) {
    return { progress: await this.myProgram.adminProgress(id, enrolmentId) };
  }

  @Put('progress')
  @ZodResponse({ status: 200, type: AdminEnrolmentProgressResponseDto })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('enrolmentId', ParseUUIDPipe) enrolmentId: string,
    @Body() body: EnrolmentProgressDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { progress: await this.myProgram.updateProgress(id, enrolmentId, body, admin.id) };
  }

  @Post('fee-payments')
  @ZodResponse({ status: 201, type: AdminEnrolmentProgressResponseDto })
  async recordFee(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('enrolmentId', ParseUUIDPipe) enrolmentId: string,
    @Body() body: RecordFeePaymentDto,
    @CurrentUser() admin: AuthUser,
  ) {
    return { progress: await this.myProgram.recordFee(id, enrolmentId, body, admin.id) };
  }

  @Delete('fee-payments/:paymentId')
  @HttpCode(HttpStatus.OK)
  @ZodResponse({ status: 200, type: AdminEnrolmentProgressResponseDto })
  async deleteFee(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('enrolmentId', ParseUUIDPipe) enrolmentId: string,
    @Param('paymentId', ParseUUIDPipe) paymentId: string,
    @CurrentUser() admin: AuthUser,
  ) {
    return {
      progress: await this.myProgram.deleteFee(id, enrolmentId, paymentId, admin.id),
    };
  }
}
