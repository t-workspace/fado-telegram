import { Module } from '@nestjs/common';
import { WebhookController } from './webhook.controller';
import { UpdateDispatcherService } from './update-dispatcher.service';
import { SessionService } from './session.service';
import { TelegramService } from './telegram.service';
import { BaAssistantService } from './ba-assistant.service';

@Module({
  controllers: [WebhookController],
  providers: [
    UpdateDispatcherService,
    SessionService,
    TelegramService,
    BaAssistantService,
  ],
})
export class WebhookModule {}
