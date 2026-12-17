import { Injectable } from '@nestjs/common';
import { ClsService } from 'nestjs-cls';

@Injectable()
export class TenantContextService {
  constructor(private readonly cls: ClsService) {}

  getRequestId(): string {
    return this.cls.getId();
  }

  getTenantId(): string | undefined {
    return this.cls.get<string>('tenantId');
  }

  setTenantId(tenantId: string): void {
    this.cls.set('tenantId', tenantId);
  }
}