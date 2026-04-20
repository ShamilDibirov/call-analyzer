import { Module } from '@nestjs/common';
import { AnchorSetsController } from './anchor-sets.controller';
import { AnchorSetsService } from './anchor-sets.service';

@Module({
  controllers: [AnchorSetsController],
  providers: [AnchorSetsService],
})
export class AnchorSetsModule {}
