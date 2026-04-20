import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { AnchorSetsService } from './anchor-sets.service';
import { CreateAnchorSetDto, UpdateAnchorSetDto } from './dto/anchor-set.dto';

@Controller('anchor-sets')
export class AnchorSetsController {
  constructor(private readonly anchorSetsService: AnchorSetsService) {}

  @Get()
  list() {
    return this.anchorSetsService.list();
  }

  @Post()
  create(@Body() dto: CreateAnchorSetDto) {
    return this.anchorSetsService.create(dto);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateAnchorSetDto) {
    return this.anchorSetsService.update(id, dto);
  }
}
