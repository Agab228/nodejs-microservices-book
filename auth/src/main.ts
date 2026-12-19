import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);
  const prefix = config.get('HTTP_PREFIX');
  app.setGlobalPrefix(prefix);
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.enableShutdownHooks();
  const swagger = new DocumentBuilder()
    .setTitle('auth')
    .setVersion('1.0')
    .build();
  SwaggerModule.setup(
    `${prefix}/docs`,
    app,
    SwaggerModule.createDocument(app, swagger),
  );

  app
    .getHttpAdapter()
    .get(`${prefix}/health`, (_req, res) =>
      res.json({ status: 'ok', service: 'auth' }),
    );
  await app.listen(
    Number(config.get('HTTP_PORT')),
    config.get<string>('HTTP_HOST') || '127.0.0.1',
  );
}
bootstrap().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
