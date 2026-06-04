import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as path from 'path';
import OpenAI from 'openai';

@Injectable()
export class BaAssistantService implements OnModuleInit {
  private readonly logger = new Logger(BaAssistantService.name);
  private openai: OpenAI;
  private systemPrompt: string = '';

  constructor(private readonly config: ConfigService) {
    const apiKey = this.config.get<string>('OPENAI_API_KEY');
    const baseURL = this.config.get<string>('OPENAI_BASE_URL');
    this.openai = new OpenAI({ apiKey, baseURL });
  }

  onModuleInit() {
    this.loadSystemPrompt();
  }

  private loadSystemPrompt() {
    try {
      const skillDir = path.join(process.cwd(), 'skill');
      const files = ['core.md', 'requirement.md', 'stack.md', 'agent-guardrails.md'];
      
      let promptParts: string[] = [];
      for (const file of files) {
        const filePath = path.join(skillDir, file);
        if (fs.existsSync(filePath)) {
          const content = fs.readFileSync(filePath, 'utf8');
          promptParts.push(`--- ${file} ---\n${content}`);
        } else {
          this.logger.warn(`File ${file} not found in skill directory.`);
        }
      }

      this.systemPrompt = promptParts.join('\n\n');
      this.logger.log(`Loaded System Prompt (${this.systemPrompt.length} chars)`);
    } catch (e) {
      this.logger.error(`Error loading system prompt: ${(e as Error).message}`);
    }
  }

  async ask(message: string, history: any[]): Promise<{ reply: string; newHistory: any[] }> {
    const messages = [
      { role: 'system', content: this.systemPrompt },
      ...history,
      { role: 'user', content: message }
    ];

    try {
      const model = this.config.get<string>('OPENAI_MODEL') || 'gpt';
      const completion = await this.openai.chat.completions.create({
        model: model,
        messages: messages as any,
        temperature: 0.7,
      });

      const reply = completion.choices[0]?.message?.content || 'Không có câu trả lời.';
      
      const newHistory = [
        ...history,
        { role: 'user', content: message },
        { role: 'assistant', content: reply }
      ];

      return { reply, newHistory };
    } catch (error) {
      this.logger.error(`OpenAI error: ${(error as Error).message}`);
      throw error;
    }
  }
}
