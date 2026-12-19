import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsUUID, IsEnum, IsOptional, Matches } from 'class-validator';
import { TransactionType } from '../transaction.types';
export class CreateTransactionDto {
  @ApiProperty() @IsUUID() userId: string;
  @ApiProperty({ description: 'Positive integer amount in kopecks, at most 30 digits', example: '10000' })
  @Matches(/^[1-9]\d{0,29}$/)
  amount: string;
  @ApiProperty({ enum: TransactionType }) @IsEnum(TransactionType) transactionType: TransactionType;
  @ApiPropertyOptional() @IsOptional() @IsUUID() recipient?: string;
}
