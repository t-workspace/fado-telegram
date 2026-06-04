import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

const KEY_PREFIX = 'tg:session:';
const DEFAULT_TTL_SECONDS = 3600;
const MAX_TURNS = 20;

@Injectable()
export class SessionService {
  private readonly logger = new Logger(SessionService.name);
  private readonly ttlSeconds: number;
  private readonly redis: Redis | null = null;

  constructor(private readonly config: ConfigService) {
    this.ttlSeconds = Number(
      config.get('ASSISTANT_SESSION_TTL_SECONDS') ?? DEFAULT_TTL_SECONDS,
    );
    const host = config.get<string>('REDIS_HOST');
    const port = config.get<number>('REDIS_PORT');
    const password = config.get<string>('REDIS_PASSWORD');

    if (host && port) {
      this.redis = new Redis({ host, port, password });
      this.logger.log(`Connected to Redis for session at ${host}:${port}`);
    } else {
      this.logger.warn('Redis not configured, session will not be persisted.');
    }
  }

  async get(telegramUserId: string): Promise<any[]> {
    if (!this.redis) return [];
    try {
      const raw = await this.redis.get(KEY_PREFIX + telegramUserId);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return parsed.history ?? [];
    } catch {
      return [];
    }
  }

  async save(telegramUserId: string, history: any[]): Promise<void> {
    if (!this.redis) return;
    const trimmed = history.slice(-MAX_TURNS);
    const payload = { history: trimmed, lastSeenAt: Date.now() };
    await this.redis.setex(
      KEY_PREFIX + telegramUserId,
      this.ttlSeconds,
      JSON.stringify(payload),
    );
  }

  async clear(telegramUserId: string): Promise<void> {
    if (!this.redis) return;
    await this.redis.del(KEY_PREFIX + telegramUserId);
  }
}
