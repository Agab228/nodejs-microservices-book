import { Controller, Get, Post, Body, Patch, Param, Delete, Query, ParseUUIDPipe } from '@nestjs/common';
import { UserService } from './user.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { GetUsersFilterDto } from './dto/get-users-filter.dto';
import { SignInDto } from './dto/sign-in.dto';
@Controller('user')
export class UserController {
  constructor(private readonly users: UserService) {}
  @Post() create(@Body() dto: CreateUserDto) {
    return this.users.create(dto);
  }
  @Get() findAll(@Query() dto: GetUsersFilterDto) {
    return this.users.findAll(dto);
  }
  @Post('verification') verification(@Body() dto: SignInDto) {
    return this.users.verification(dto);
  }
  @Get(':id') findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.findOne(id);
  }
  @Patch(':id') update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUserDto) {
    return this.users.update(id, dto);
  }
  @Delete(':id') remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.users.remove(id);
  }
}
