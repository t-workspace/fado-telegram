import { Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UpdateDispatcherService } from './update-dispatcher.service';

@Controller('webhook')
export class WebhookController {
  private readonly secretToken: string;

  constructor(
    private readonly dispatcher: UpdateDispatcherService,
    private readonly config: ConfigService,
  ) {
    this.secretToken = config.get<string>('TELEGRAM_WEBHOOK_SECRET') || '';
  }

  @Post('telegram')
  @HttpCode(200)
  async handleTelegramUpdate(@Req() req: any, @Body() update: any): Promise<void> {
    const token = req.headers['x-telegram-bot-api-secret-token'];
    if (this.secretToken && token !== this.secretToken) {
      return;
    }
    await this.dispatcher.handle(update);
  }
}
