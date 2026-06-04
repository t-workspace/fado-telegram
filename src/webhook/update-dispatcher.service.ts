import { Injectable, Logger } from '@nestjs/common';
import { TelegramService } from './telegram.service';
import { SessionService } from './session.service';
import { BaAssistantService } from './ba-assistant.service';

const RESET_MESSAGE = 'Đã reset cuộc hội thoại. Bạn cần tôi giúp gì?';
const FATAL_ERROR_MESSAGE = 'Có lỗi xảy ra, vui lòng thử lại sau.';

@Injectable()
export class UpdateDispatcherService {
  private readonly logger = new Logger(UpdateDispatcherService.name);

  constructor(
    private readonly telegram: TelegramService,
    private readonly session: SessionService,
    private readonly assistant: BaAssistantService,
  ) {}

  async handle(update: any): Promise<void> {
    try {
      await this.dispatch(update);
    } catch (error) {
      const msg = (error as Error)?.message ?? String(error);
      this.logger.error(
        `Update ${update.update_id} failed: ${msg}`,
        (error as Error)?.stack,
      );
      const chatId = update.message?.chat?.id;
      if (chatId) {
        await this.telegram.sendMessage(chatId, FATAL_ERROR_MESSAGE);
      }
    }
  }

  private async dispatch(update: any): Promise<void> {
    const message = update.message;
    if (!message || !message.text || !message.from) return;

    const text = message.text.trim();
    const chatId = message.chat.id;
    const telegramUserId = String(message.from.id);

    if (text === '/reset' || text === '/start') {
      await this.session.clear(telegramUserId);
      await this.telegram.sendMessage(chatId, RESET_MESSAGE);
      return;
    }

    const history = await this.session.get(telegramUserId);

    await this.telegram.sendChatAction(chatId, 'typing');
    const typingInterval = setInterval(() => {
      this.telegram.sendChatAction(chatId, 'typing').catch((e) => 
        this.logger.error(`Typing error: ${(e as Error).message}`)
      );
    }, 2000);

    let result;
    try {
      result = await this.assistant.ask(text, history);
    } finally {
      clearInterval(typingInterval);
    }

    await this.telegram.sendMessage(chatId, result.reply, 'Markdown');

    await this.session.save(telegramUserId, result.newHistory);
  }
}
