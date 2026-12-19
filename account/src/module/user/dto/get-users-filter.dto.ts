import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsArray, IsUUID, IsString, IsOptional, IsInt, Min, Max } from 'class-validator';
const array = ({ value }) => (Array.isArray(value) ? value : String(value).split(','));
export class GetUsersFilterDto {
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @Transform(array) @IsArray() @IsUUID('4', { each: true }) userIds?: string[];
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @Transform(array) @IsArray() @IsString({ each: true }) phones?: string[];
  @ApiPropertyOptional() @IsOptional() @IsString() login?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) take?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) skip?: number;
}
