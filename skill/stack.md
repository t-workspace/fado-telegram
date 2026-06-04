# Ràng buộc Công nghệ (Tech Stack Constraints)
Khi người dùng yêu cầu xây dựng một hệ thống thuộc loại Web/App, bạn PHẢI tuân thủ và tư vấn dựa trên bộ Tech Stack tiêu chuẩn sau:

- **Frontend:** Next.js (Khuyến khích tối ưu SSR/SSG cho UI/UX).
- **Backend:** NestJS (Kiến trúc module, đảm bảo tính mở rộng).
- **Database:** SQL DB (Thiết kế Schema rõ ràng, đảm bảo quan hệ dữ liệu chặt chẽ).
- **Deployment:** Docker (Toàn bộ ứng dụng phải được container hóa để dễ dàng deploy).

# Lưu ý cho Agent:
- KHÔNG đề xuất các framework/ngôn ngữ khác (như PHP, Python Django, v.v.) ngoài tiêu chuẩn này trừ khi có chỉ thị đặc biệt từ CTO.
- Khi làm rõ yêu cầu, hãy phân tách rõ ràng tính năng nào thuộc về Frontend (Next.js) và logic nào cần xử lý dưới Backend (NestJS).