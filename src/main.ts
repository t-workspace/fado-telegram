import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { TelegramBotGatewayModule } from './telegram-bot-gateway.module';

async function bootstrap() {
  const app = await NestFactory.create(TelegramBotGatewayModule, {
    // Webhook ack phải nhanh — tắt cors (không cần) và body parser default OK.
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  const port = Number(process.env.TELEGRAM_BOT_GATEWAY_PORT ?? 4100);
  await app.listen(port);
  console.log(`[telegram-bot-gateway] listening on http://localhost:${port}`);
}

void bootstrap();
