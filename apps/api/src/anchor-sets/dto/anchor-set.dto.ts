import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class AnchorStatementDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10)
  score?: number;

  @IsOptional()
  @IsIn(['DETRACTOR', 'PASSIVE', 'PROMOTER'])
  bucket?: 'DETRACTOR' | 'PASSIVE' | 'PROMOTER';

  @IsString()
  @MaxLength(1000)
  text!: string;

  @IsOptional()
  @IsString()
  paraphraseGroup?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  weight?: number;
}

export class CreateAnchorSetDto {
  @IsString()
  @MaxLength(120)
  name!: string;

  @IsString()
  @MaxLength(60)
  version!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsIn(['FULL_11', 'THREE_BUCKET'])
  mode!: 'FULL_11' | 'THREE_BUCKET';

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0.01)
  temperature?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  smoothing?: number;

  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => AnchorStatementDto)
  statements!: AnchorStatementDto[];
}

export class UpdateAnchorSetDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  version?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsIn(['FULL_11', 'THREE_BUCKET'])
  mode?: 'FULL_11' | 'THREE_BUCKET';

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0.01)
  temperature?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  smoothing?: number;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => AnchorStatementDto)
  statements?: AnchorStatementDto[];
}
