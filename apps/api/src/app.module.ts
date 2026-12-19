import { Module } from '@nestjs/common';
import { HealthController } from './health/health.controller';
import { PostsModule } from './posts/posts.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [PrismaModule, PostsModule],
  controllers: [HealthController],
})
export class AppModule {}
