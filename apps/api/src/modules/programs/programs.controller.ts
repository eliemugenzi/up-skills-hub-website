import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ZodResponse } from 'nestjs-zod';
import { Public } from '../../common/decorators/auth.decorators';
import { ProgramListResponseDto, ProgramResponseDto } from './programs.dto';
import { ProgramsService } from './programs.service';

@ApiTags('programs')
@Controller('programs')
export class ProgramsController {
  constructor(private readonly programs: ProgramsService) {}

  /** FR-CRS-01, FR-CRS-03: the published catalogue in the Admin's order. */
  @Public()
  @Get()
  @ZodResponse({ status: 200, type: ProgramListResponseDto })
  async list() {
    return { programs: await this.programs.listPublished() };
  }

  /** FR-CRD-01: one published program. Unpublished programs are not found. */
  @Public()
  @Get(':slug')
  @ZodResponse({ status: 200, type: ProgramResponseDto })
  async get(@Param('slug') slug: string) {
    return { program: await this.programs.getPublished(slug) };
  }
}
