import { Controller, Get, Post, Body, Param, Query, ParseUUIDPipe } from '@nestjs/common';
import { TransactionService } from './transaction.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { GetTransactionsFilterDto } from './dto/get-transactions-filter.dto';
@Controller()
export class TransactionController {
  constructor(private readonly transactions: TransactionService) {}
  @Post() create(@Body() dto: CreateTransactionDto) {
    return this.transactions.create(dto);
  }
  @Get() findAll(@Query() dto: GetTransactionsFilterDto) {
    return this.transactions.getTransactions(dto);
  }
  @Get(':id') findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.transactions.getTransaction(id);
  }
}
