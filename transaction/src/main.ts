import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './module/app.module';
import { MicroserviceOptions } from '@nestjs/microservices';
import { kafkaOptionsFactory } from './config/kafka/kafka.config';
async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const prefix = config.get('HTTP_PREFIX');
  app.setGlobalPrefix(prefix);
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
  app.enableShutdownHooks();
  const swagger = new DocumentBuilder().setTitle('transaction').setVersion('1.0').build();
  SwaggerModule.setup(`${prefix}/docs`, app, SwaggerModule.createDocument(app, swagger));
  app.connectMicroservice<MicroserviceOptions>(kafkaOptionsFactory());
  await app.startAllMicroservices();
  app.getHttpAdapter().get(`${prefix}/health`, (_req, res) => res.json({ status: 'ok', service: 'transaction' }));
  await app.listen(Number(config.get('HTTP_PORT')), config.get<string>('HTTP_HOST') || '127.0.0.1');
}
bootstrap().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
