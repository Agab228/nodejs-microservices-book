import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import {
  GetUsersByFiltersParam,
  GetUsersResponse,
  VerificationParams,
} from './account.types';

@Injectable()
export class InternalAccountService {
  constructor(
    private readonly config: ConfigService,
    private readonly httpService: HttpService,
  ) {}

  async verification(params: VerificationParams): Promise<boolean> {
    const url = `${this.config.get('ACCOUNT_URL')}/user/verification`;
    const res = await this.httpService.axiosRef.post(url, params, {
      timeout: 5000,
    });

    return res.data;
  }

  async GetUsersByFilter(
    params: GetUsersByFiltersParam,
  ): Promise<GetUsersResponse> {
    const url = `${this.config.get('ACCOUNT_URL')}/user`;
    const res = await this.httpService.axiosRef.get(url, {
      params,
      timeout: 5000,
      paramsSerializer: { indexes: null },
    });

    return res.data;
  }
}
