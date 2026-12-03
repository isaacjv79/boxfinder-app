import { Global, Module } from '@nestjs/common';
import { ContainerAccessService } from './container-access.service';

@Global()
@Module({
  providers: [ContainerAccessService],
  exports: [ContainerAccessService],
})
export class AccessModule {}
