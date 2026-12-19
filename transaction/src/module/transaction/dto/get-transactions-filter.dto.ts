import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsArray, IsUUID, IsString, IsEnum, IsOptional, IsInt, Min, Max } from 'class-validator';
import { TransactionType, TransactionStatus } from '../transaction.types';
const array = ({ value }) => (Array.isArray(value) ? value : String(value).split(','));
export class GetTransactionsFilterDto {
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @Transform(array) @IsArray() @IsUUID('4', { each: true }) ids?: string[];
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @Transform(array) @IsArray() @IsUUID('4', { each: true }) userIds?: string[];
  @ApiPropertyOptional({ type: [String] }) @IsOptional() @Transform(array) @IsArray() @IsString({ each: true }) amounts?: string[];
  @ApiPropertyOptional({ enum: TransactionType }) @IsOptional() @IsEnum(TransactionType) transactionType?: TransactionType;
  @ApiPropertyOptional({ enum: TransactionStatus }) @IsOptional() @IsEnum(TransactionStatus) status?: TransactionStatus;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) take?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(0) skip?: number;
}
