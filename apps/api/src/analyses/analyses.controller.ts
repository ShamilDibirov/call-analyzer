import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { StartAnalysisDto } from './dto/start-analysis.dto';
import { AnalysesService } from './analyses.service';

@Controller('analyses')
export class AnalysesController {
  constructor(private readonly analysesService: AnalysesService) {}

  @Post(':id/start')
  start(@Param('id') id: string, @Body() dto: StartAnalysisDto) {
    return this.analysesService.start(id, dto);
  }

  @Get(':id')
  get(@Param('id') id: string) {
    return this.analysesService.get(id);
  }

  @Get(':id/result')
  getResult(@Param('id') id: string) {
    return this.analysesService.getResult(id);
  }
}
