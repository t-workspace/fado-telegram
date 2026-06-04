import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';

@Injectable()
export class TelegramService {
  private readonly logger = new Logger(TelegramService.name);
  private readonly botToken: string;
  private readonly apiUrl: string;

  constructor(private readonly config: ConfigService) {
    this.botToken = this.config.getOrThrow<string>('TELEGRAM_BOT_TOKEN');
    this.apiUrl = `https://api.telegram.org/bot${this.botToken}`;
  }

  async sendMessage(chatId: number, text: string, parseMode?: string): Promise<void> {
    try {
      await axios.post(`${this.apiUrl}/sendMessage`, {
        chat_id: chatId,
        text,
        parse_mode: parseMode,
      });
    } catch (e) {
      this.logger.error(`Lỗi gửi tin nhắn Telegram: ${(e as Error).message}`);
    }
  }

  async sendChatAction(chatId: number, action: string): Promise<void> {
    try {
      await axios.post(`${this.apiUrl}/sendChatAction`, {
        chat_id: chatId,
        action,
      });
    } catch (e) {
      this.logger.error(`Lỗi gửi chat action: ${(e as Error).message}`);
    }
  }
}
