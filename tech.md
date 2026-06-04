# FADO Chatbot Telegram - Tóm Tắt Kỹ Thuật

## Tổng Quan Dự Án

**Tên dự án:** fado-chatbot-telegram  
**Mục tiêu:** Xây dựng một chatbot Telegram tích hợp AI để hỗ trợ phân tích yêu cầu kinh doanh (Business Analyst).  
**Stack công nghệ chính:** NestJS, TypeScript, OpenAI, Redis, Telegram Bot API

---

## Kiến Trúc Hệ Thống

### 1. **Backend Framework: NestJS 11.0.1**

- Kiến trúc module-based, đảm bảo tính mở rộng
- Sử dụng Dependency Injection để quản lý các service
- Global Pipes cho validation (whitelist, transform, implicit conversion)
- Endpoint webhook để nhận updates từ Telegram

### 2. **Cấu Trúc Module**

```
src/
├── main.ts                          # Entry point, khởi động app trên port 4100
├── telegram-bot-gateway.module.ts  # Module chính, import ConfigModule, WebhookModule
└── webhook/
    ├── webhook.module.ts           # Module định nghĩa controller + services
    ├── webhook.controller.ts        # HTTP controller xử lý POST /webhook/telegram
    ├── telegram.service.ts          # Service gửi tin nhắn qua Telegram API
    ├── session.service.ts           # Service lưu trữ session trên Redis
    ├── update-dispatcher.service.ts # Service xử lý logic nhận/phát tin nhắn
    └── ba-assistant.service.ts      # Service tích hợp OpenAI API
└── health/
    └── health.controller.ts         # Health check endpoint
```

---

## Chi Tiết Các Component

### **1. main.ts - Entry Point**

- Tạo NestJS app từ TelegramBotGatewayModule
- Áp dụng global ValidationPipe
- Lắng nghe trên port từ biến `TELEGRAM_BOT_GATEWAY_PORT` (default 4100)
- Hỗ trợ TypeScript implicit conversion

### **2. webhook.controller.ts - Webhook Handler**

**Endpoint:** `POST /webhook/telegram`

```typescript
async handleTelegramUpdate(@Req() req, @Body() update: any): Promise<void>
```

- Xác thực token bảo mật qua header `x-telegram-bot-api-secret-token`
- Gọi dispatcher để xử lý update
- Returns 200 OK ngay lập tức (webhook pattern)

**Biến môi trường cần:**

- `TELEGRAM_WEBHOOK_SECRET`: Token bảo mật từ Telegram

### **3. telegram.service.ts - Telegram API Client**

Chức năng:

- **sendMessage()**: Gửi tin nhắn qua Telegram API
  - Hỗ trợ parse mode (Markdown, HTML)
  - Log lỗi nếu gửi thất bại
- **sendChatAction()**: Hiển thị trạng thái (ví dụ: "typing")
  - Duy trì feedback cho user về processing

**Biến môi trường cần:**

- `TELEGRAM_BOT_TOKEN`: Token của Telegram bot

### **4. session.service.ts - Session Management**

Lưu trữ lịch sử chat trên Redis (nếu có).

**Cấu trúc:**

- **Key prefix:** `tg:session:` + telegramUserId
- **TTL (Time-to-live):** 3600 giây (1 giờ) - configurable qua `ASSISTANT_SESSION_TTL_SECONDS`
- **Max turns:** Giữ tối đa 20 lần tương tác để tiết kiệm storage

**Các phương thức:**

- `get(telegramUserId)`: Lấy lịch sử chat từ Redis
- `save(telegramUserId, history)`: Lưu lịch sử (trim xuống 20 messages gần nhất)
- `clear(telegramUserId)`: Xóa session (khi user gõ `/reset` hoặc `/start`)

**Lưu ý:**

- Nếu Redis không config, session sẽ không được lưu (fallback về rỗng)
- Redis connection log được in ra khi service khởi động

**Biến môi trường cần:**

- `REDIS_HOST`
- `REDIS_PORT`
- `REDIS_PASSWORD` (optional)
- `ASSISTANT_SESSION_TTL_SECONDS` (default: 3600)

### **5. ba-assistant.service.ts - AI Assistant**

Tích hợp OpenAI API để trả lời câu hỏi dựa trên system prompt.

**Workflow:**

1. **OnModuleInit**: Load system prompt từ 4 file markdown:
   - `skill/core.md` - Vai trò của BA Assistant
   - `skill/requirement.md` - Hướng dẫn thu thập thông tin BRD
   - `skill/stack.md` - Ràng buộc tech stack (Next.js, NestJS, SQL, Docker)
   - `skill/agent-guardrails.md` - Guardrails & constraints

2. **ask(message, history)**: Gọi OpenAI chat completion
   - Input: User message + lịch sử chat
   - Model: Configurable via `OPENAI_MODEL` (default: 'gpt')
   - Temperature: 0.7 (balanced creativity + consistency)
   - Output: Reply text + updated history (thêm user + assistant messages)

**Lưu ý:**

- System prompt được load 1 lần khi service khởi động
- Nếu file skill không tìm thấy, log warning nhưng không crash
- Chat history được append từ Redux, nên sử dụng stateless design

**Biến môi trường cần:**

- `OPENAI_API_KEY`
- `OPENAI_BASE_URL` (optional, cho self-hosted models)
- `OPENAI_MODEL` (default: 'gpt')

### **6. update-dispatcher.service.ts - Main Logic Orchestrator**

Điều phối toàn bộ flow xử lý tin nhắn.

**Workflow (dispatch method):**

```
1. Extract message data:
   - message.text (trim whitespace)
   - message.chat.id
   - message.from.id (telegramUserId)

2. Handle commands:
   - /reset, /start → Clear session, reply RESET_MESSAGE

3. Process user message:
   - Retrieve session history from Redis
   - Send "typing" status (renewed every 2 seconds while waiting)
   - Call assistant.ask(text, history)
   - Send reply with Markdown parse mode
   - Save updated history to session

4. Error handling:
   - Catch errors, log with stack trace
   - Send FATAL_ERROR_MESSAGE to user
```

**Constants:**

- `RESET_MESSAGE`: "Đã reset cuộc hội thoại. Bạn cần tôi giúp gì?"
- `FATAL_ERROR_MESSAGE`: "Có lỗi xảy ra, vui lòng thử lại sau."

### **7. health.controller.ts - Health Check**

**Endpoint:** `GET /health`

```json
{
  "status": "ok",
  "app": "telegram-bot-gateway"
}
```

Dùng để kiểm tra xem server còn hoạt động không.

---

## Flow Xử Lý Tin Nhắn Từ A-Z

```
┌─────────────────────────────────────────────────────────────┐
│ 1. Telegram sends webhook with update                       │
│    POST /webhook/telegram                                   │
└─────────────────────┬───────────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────────────┐
│ 2. webhook.controller validates secret token                │
│    (from header x-telegram-bot-api-secret-token)            │
└─────────────────────┬───────────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────────────┐
│ 3. update-dispatcher.handle() calls dispatch()              │
│    a. Parse message.text, chat.id, from.id                  │
│    b. Check if /reset or /start → clear session             │
│    c. Otherwise: retrieve history from Redis                │
└─────────────────────┬───────────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────────────┐
│ 4. telegram.sendChatAction('typing')                        │
│    Refresh every 2 seconds while processing                 │
└─────────────────────┬───────────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────────────┐
│ 5. ba-assistant.ask(text, history)                          │
│    a. Build messages array: [system prompt, history, user]  │
│    b. Call OpenAI API                                       │
│    c. Return { reply, newHistory }                          │
└─────────────────────┬───────────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────────────┐
│ 6. telegram.sendMessage(reply, 'Markdown')                  │
│    Send AI response back to user                            │
└─────────────────────┬───────────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────────────┐
│ 7. session.save(telegramUserId, newHistory)                 │
│    a. Trim history to last 20 messages                      │
│    b. Set Redis key with TTL (3600s)                        │
└─────────────────────┬───────────────────────────────────────┘
                      │
                    Return 200 OK
```

---

## Biến Môi Trường (Environment Variables)

| Biến                            | Mô Tả                  | Bắt buộc | Default |
| ------------------------------- | ---------------------- | -------- | ------- |
| `TELEGRAM_BOT_GATEWAY_PORT`     | Port server lắng nghe  | ❌       | 4100    |
| `TELEGRAM_BOT_TOKEN`            | Token của Telegram bot | ✅       | -       |
| `TELEGRAM_WEBHOOK_SECRET`       | Token bảo mật webhook  | ✅       | -       |
| `REDIS_HOST`                    | Hostname Redis         | ❌       | -       |
| `REDIS_PORT`                    | Port Redis             | ❌       | -       |
| `REDIS_PASSWORD`                | Password Redis         | ❌       | -       |
| `ASSISTANT_SESSION_TTL_SECONDS` | TTL session (giây)     | ❌       | 3600    |
| `OPENAI_API_KEY`                | OpenAI API key         | ✅       | -       |
| `OPENAI_BASE_URL`               | Custom OpenAI endpoint | ❌       | -       |
| `OPENAI_MODEL`                  | Model name             | ❌       | gpt     |

---

## Skill Files (AI Prompts)

Các file markdown trong thư mục `skill/` được load khi app khởi động:

### **core.md** - Vai trò BA

- Định nghĩa AI là Business Analyst chuyên nghiệp
- Quy trình strict 4 bước: Brainstorming → Categorization → Evaluation → Action
- 4 loại sản phẩm: Web/App, Prompt template, Skill, Khác
- 4 cấp độ yêu cầu (Core, Company-wide, Team-specific, Support/Easy)
- Khi nào cần lên BRD (Business Requirements Document)

### **requirement.md** - Hướng dẫn thu thập BRD

- Cấu trúc câu hỏi: Overview, As-is/Pain points, Features, Non-functional
- Giúp AI hỏi user một cách có cấu trúc để thu thập yêu cầu

### **stack.md** - Tech Stack Constraints

- Frontend: Next.js
- Backend: NestJS
- Database: SQL DB
- Deployment: Docker
- AI không được đề xuất công nghệ khác ngoại trừ có chỉ thị CTO

### **agent-guardrails.md** - Guardrails & Constraints

- Bắt buộc estimate (man-days) sau khi chốt phạm vi
- Không sinh code chi tiết (chỉ minh họa)
- Chống hallucination: từ chối yêu cầu phi thực tế
- Từ chối yêu cầu ngoài luồng (off-topic)

---

## Dependencies

### Production

| Package                  | Version | Mục đích                   |
| ------------------------ | ------- | -------------------------- |
| @nestjs/common           | ^11.0.1 | Core NestJS                |
| @nestjs/core             | ^11.0.1 | Core NestJS                |
| @nestjs/config           | ^4.0.2  | Configuration management   |
| @nestjs/platform-express | ^11.0.1 | HTTP server                |
| @nestjs/swagger          | ^11.4.4 | API documentation          |
| openai                   | ^6.37.0 | OpenAI API client          |
| axios                    | ^1.13.0 | HTTP client (Telegram API) |
| ioredis                  | ^5.4.1  | Redis client               |
| class-transformer        | ^0.5.1  | DTO transformation         |
| class-validator          | ^0.14.2 | Validation decorators      |
| dotenv                   | ^16.4.5 | Environment variables      |
| reflect-metadata         | ^0.2.2  | Metadata reflection        |
| rxjs                     | ^7.8.1  | Reactive programming       |
| swagger-ui-express       | ^5.0.1  | Swagger UI                 |

### Development

- @nestjs/cli ^11.0.0
- TypeScript ^5.7.3
- Jest (testing)

---

## Workflow Pengembangan

### **Start Development**

```bash
pnpm install        # Install dependencies
pnpm run start:dev  # Watch mode
```

### **Build & Production**

```bash
pnpm run build      # Compile to dist/
pnpm run start:prod # Run compiled version
```

### **Linting & Testing**

```bash
pnpm run lint       # Run ESLint + fix
pnpm run test       # Unit tests
pnpm run test:e2e   # E2E tests
pnpm run test:cov   # Coverage report
```

---

## Deployment

### Docker Setup (TODO)

- Cần tạo Dockerfile để containerize app
- Setup Docker Compose với Redis service
- Tham khảo `stack.md` - yêu cầu Docker deployment

### Environment Setup

1. Copy `.env.example` → `.env`
2. Điền các biến môi trường bắt buộc:
   - TELEGRAM_BOT_TOKEN
   - TELEGRAM_WEBHOOK_SECRET
   - OPENAI_API_KEY
3. (Optional) Config Redis nếu cần session persistence

---

## Điểm Yếu & Cải Tiến

### Điểm yếu hiện tại:

1. ❌ Chưa có Docker support (bắt buộc per stack.md)
2. ❌ Session chỉ lưu nếu Redis có, không có fallback DB
3. ❌ Không có rate limiting hay abuse protection
4. ❌ Chưa test E2E đầy đủ (test file reference `AppModule` không tồn tại)
5. ❌ Không có caching cho system prompt (reload từ file mỗi lần init)

### Cải tiến đề xuất:

1. Tạo Dockerfile + Docker Compose (redis + app)
2. Thêm database fallback cho session (SQLite hoặc PostgreSQL)
3. Thêm rate limiting middleware
4. Cache system prompt hoặc load từ database
5. Thêm structured logging (Winston/Bunyan)
6. Monitoring & alerting integration

---

## API Reference

### Public Endpoints

#### 1. **Health Check**

```
GET /health
Response:
{
  "status": "ok",
  "app": "telegram-bot-gateway"
}
```

#### 2. **Telegram Webhook**

```
POST /webhook/telegram
Headers:
  x-telegram-bot-api-secret-token: <TELEGRAM_WEBHOOK_SECRET>
Body: (Telegram Update object)
{
  "update_id": 123456789,
  "message": {
    "message_id": 1,
    "date": 1234567890,
    "chat": { "id": 987654321, "type": "private" },
    "from": { "id": 111111111, "first_name": "User" },
    "text": "Hello!"
  }
}
Response: 200 OK (empty)
```

---

## Tổng Kết

**fado-chatbot-telegram** là một chatbot Telegram được xây dựng trên NestJS, tích hợp OpenAI API để hỗ trợ Business Analyst. Hệ thống:

- ✅ Nhận webhook từ Telegram, validate security token
- ✅ Lưu trữ lịch sử chat trên Redis với TTL 1 giờ
- ✅ Tương tác với OpenAI dựa trên system prompt từ skill files
- ✅ Hỗ trợ commands `/reset` và `/start`
- ✅ Hiển thị trạng thái "typing" realtime
- ✅ Global validation & error handling

**Sẵn sàng mở rộng:** Kiến trúc module NestJS cho phép dễ dàng thêm features mới mà không ảnh hưởng code cũ.
