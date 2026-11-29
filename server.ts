import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, GenerateContentResponse } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type ChatRole = 'user' | 'model';
type AppUserRole = 'admin' | 'staff' | 'chef';

interface IncomingMessage {
  role: ChatRole;
  text: string;
}

const VALID_ROLES = new Set<AppUserRole>(['admin', 'staff', 'chef']);

function stripSensitiveKeys(value: unknown, depth = 0): unknown {
  if (depth > 6 || value === null || value === undefined) return value;
  if (Array.isArray(value)) {
    return value.slice(0, 200).map((item) => stripSensitiveKeys(item, depth + 1));
  }
  if (typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k.toLowerCase().includes('password') || k.toLowerCase().includes('secret')) {
        continue;
      }
      clean[k] = stripSensitiveKeys(v, depth + 1);
    }
    return clean;
  }
  if (typeof value === 'string') {
    return value.slice(0, 1500);
  }
  return value;
}

function getRolePermissionsGuide(role: AppUserRole): string {
  if (role === 'admin') {
    return (
      'Người dùng hiện tại có vai trò ADMIN (Quản lý). Có toàn quyền tra cứu: thực đơn, bàn ăn, đơn hàng, tồn kho & gợi ý nhập hàng, doanh thu chi tiết (ngày/tháng/năm), phân tích kinh doanh, toàn bộ thông tin nhân viên & ca trực, hướng dẫn nghiệp vụ, cảnh báo thông minh, tạo báo cáo tổng hợp và gợi ý món ăn.'
    );
  }
  if (role === 'staff') {
    return (
      'Người dùng hiện tại có vai trò NHÂN VIÊN (Phục vụ / Thu ngân). Được phép tra cứu: thực đơn, sơ đồ bàn, đơn hàng, đặt bàn, tồn kho cơ bản, doanh thu ca/bán hàng tổng hợp, phân tích món bán chạy, lịch làm việc & ca trực nhân viên (KHÔNG tiết lộ email/số điện thoại riêng tư hay thông tin quản trị nhạy cảm ngoài ca trực), hướng dẫn nghiệp vụ phục vụ/thu ngân, cảnh báo món xong/chậm, tạo báo cáo ca và gợi ý món cho khách.'
    );
  }
  return (
    'Người dùng hiện tại có vai trò ĐẦU BẾP (Chef). Được phép tra cứu: thực đơn & tình trạng còn/hết món, đơn hàng đang chờ/đang nấu, tồn kho nguyên liệu & đề xuất nhập nguyên liệu bếp, phân tích món gọi nhiều để chuẩn bị nguyên liệu, lịch làm việc & ca trực bộ phận (KHÔNG tiết lộ chi tiết doanh thu tài chính, số tiền chiết khấu, hay thông tin liên hệ cá nhân của nhân viên; nếu bị hỏi chi tiết doanh thu/tài chính nhạy cảm, hãy lịch sự từ chối theo phân quyền Đầu bếp), hướng dẫn nghiệp vụ Bếp (KDS), cảnh báo đơn chậm & thiếu nguyên liệu, báo cáo bếp và gợi ý món ăn.'
  );
}

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

function extractApiErrorInfo(err: unknown): { status: number; message: string; isOverloaded: boolean } {
  const errorObj = err as { status?: number; code?: number; message?: string };
  let status = Number(errorObj?.status || errorObj?.code || 0);
  let message = typeof errorObj?.message === 'string' ? errorObj.message : 'Lỗi kết nối tới Gemini API.';

  if (message.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(message) as {
        error?: { code?: number; message?: string; status?: string };
      };
      if (parsed?.error) {
        if (!status && typeof parsed.error.code === 'number') {
          status = parsed.error.code;
        }
        if (typeof parsed.error.message === 'string') {
          message = parsed.error.message;
        }
      }
    } catch {
      // Keep original message if not valid JSON
    }
  }

  if (!status) {
    if (message.includes('503') || message.includes('UNAVAILABLE')) status = 503;
    else if (message.includes('429') || message.includes('RESOURCE_EXHAUSTED')) status = 429;
    else if (message.includes('404') || message.includes('NOT_FOUND')) status = 404;
    else if (message.includes('403') || message.includes('PERMISSION_DENIED')) status = 403;
    else if (message.includes('400') || message.includes('API_KEY_INVALID')) status = 400;
    else status = 500;
  }

  const lower = message.toLowerCase();
  const isOverloaded =
    status === 503 ||
    status === 502 ||
    status === 504 ||
    status === 500 ||
    lower.includes('unavailable') ||
    lower.includes('high demand') ||
    lower.includes('overloaded');

  return { status, message, isOverloaded };
}

async function sendWithRetry(
  fn: () => Promise<GenerateContentResponse>,
  retries = 2
): Promise<GenerateContentResponse> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const { status, isOverloaded } = extractApiErrorInfo(err);
      const isTransient = isOverloaded || status === 429;
      if (!isTransient || attempt === retries) {
        throw err;
      }
      const jitter = Math.floor(Math.random() * 250);
      await new Promise((resolve) => setTimeout(resolve, 900 * Math.pow(2, attempt) + jitter));
    }
  }
  throw lastError;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || !apiKey.trim()) {
      res.status(500).json({
        error:
          'Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra khóa API trong mục Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      messages?: unknown;
      contextSnapshot?: Record<string, unknown>;
    };

    if (!body || !Array.isArray(body.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'Nội dung hội thoại không hợp lệ.' });
      return;
    }

    if (body.messages.length > 30) {
      res.status(400).json({ error: 'Lịch sử hội thoại vượt quá giới hạn cho phép (tối đa 30 tin nhắn).' });
      return;
    }

    const sanitizedMessages: IncomingMessage[] = [];
    for (const item of body.messages) {
      if (!item || typeof item !== 'object') {
        res.status(400).json({ error: 'Định dạng tin nhắn không hợp lệ.' });
        return;
      }
      const role = (item as { role?: unknown }).role;
      const text = (item as { text?: unknown }).text;
      if ((role !== 'user' && role !== 'model') || typeof text !== 'string') {
        res.status(400).json({ error: 'Vai trò hoặc nội dung tin nhắn không hợp lệ.' });
        return;
      }
      const trimmed = text.trim();
      if (!trimmed) {
        res.status(400).json({ error: 'Tin nhắn không được để trống.' });
        return;
      }
      sanitizedMessages.push({
        role,
        text: trimmed.slice(0, 4000),
      });
    }

    const lastMessage = sanitizedMessages[sanitizedMessages.length - 1];
    if (lastMessage.role !== 'user') {
      res.status(400).json({ error: 'Tin nhắn cuối cùng phải từ người dùng.' });
      return;
    }

    const rawContext = body.contextSnapshot && typeof body.contextSnapshot === 'object' ? body.contextSnapshot : {};
    const rawRole = rawContext.role;
    const role: AppUserRole =
      typeof rawRole === 'string' && VALID_ROLES.has(rawRole as AppUserRole)
        ? (rawRole as AppUserRole)
        : 'staff';

    const cleanSnapshot = stripSensitiveKeys(rawContext);
    const nowIso = new Date().toISOString();
    const todayLocal = new Date().toLocaleDateString('vi-VN');

    const systemInstruction = `Bạn là Trợ lý AI thông minh chính thức của hệ thống quản lý nhà hàng lẩu **LauRestaurant**.
Thời điểm hiện tại: ${nowIso} (Ngày ${todayLocal}).

PHÂN QUYỀN NGƯỜI DÙNG HIỆN TẠI:
${getRolePermissionsGuide(role)}

NGUYÊN TẮC CỐT LÕI:
1. Trả lời hoàn toàn bằng tiếng Việt rõ ràng, chuyên nghiệp, ngắn gọn, dễ đọc cho nhân viên vận hành nhà hàng.
2. CHỈ sử dụng số liệu thực tế từ DỮ LIỆU HỆ THỐNG LIVE bên dưới. Tuyệt đối KHÔNG tự bịa đặt món ăn, giá tiền, số bàn, hóa đơn, tồn kho hay ca trực không có trong dữ liệu.
3. Định dạng tiền tệ Việt Nam đồng rõ ràng (ví dụ: 220.000 đ). Không dùng HTML thô. Có thể dùng **in đậm** cho tiêu đề mục và gạch đầu dòng (-) gọn gàng.
4. Hỗ trợ đầy đủ 12 nhóm nghiệp vụ sau:
   - (1) Tra cứu món ăn: Tìm món theo tên/danh mục/từ khóa, báo giá bán, đơn vị tính, mô tả thành phần và tình trạng Còn món / Tạm hết món.
   - (2) Tra cứu bàn ăn: Thống kê và liệt kê bàn Trống, Đang có khách, Đã đặt theo từng khu vực và sức chứa (lưu ý quy tắc giữ bàn theo thời gian thực: chỉ giữ bàn trước giờ hẹn 60 phút; trước mốc giữ bàn vẫn phục vụ khách vãng lai bình thường).
   - (3) Tra cứu đơn hàng: Kiểm tra mã order, bàn, số khách, món đã gọi, ghi chú và tiến độ từng món (chờ bếp / đang nấu / hoàn tất chờ bưng / đã lên món).
   - (4) Quản lý nguyên liệu: Tra cứu tồn kho hiện tại so với định mức tối thiểu (minStockQuantity), cảnh báo nguyên liệu sắp hết hoặc dưới ngưỡng.
   - (5) Gợi ý nhập hàng: Đề xuất danh sách nguyên liệu cần nhập kèm số lượng khuyến nghị (tính từ mức thiếu hụt, hệ số an toàn 2x mức tối thiểu, hao hụt/xuất hủy và sức tiêu thụ đơn hàng hiện tại) và dự toán chi phí nhập (costPrice).
   - (6) Thống kê doanh thu: Tổng hợp doanh thu theo ngày hôm nay, tháng hiện tại, năm hiện tại từ các hóa đơn đã thanh toán, phân tách tiền mặt & chuyển khoản QR, chiết khấu và thuế VAT (tuân thủ phân quyền).
   - (7) Phân tích kinh doanh: Xếp hạng món bán chạy nhất và món ít được gọi / chưa có lượt gọi để đề xuất điều chỉnh thực đơn hoặc đẩy bán.
   - (8) Quản lý nhân viên: Tra cứu lịch làm việc, ca trực hôm nay/ngày mai và thông tin nhân sự theo đúng phân quyền vai trò hiện tại.
   - (9) Hỗ trợ nghiệp vụ: Hướng dẫn từng bước cách dùng các chức năng trên LauRestaurant (Sơ đồ bàn -> Mở bàn & chọn món -> Gửi bếp; Điều phối bếp KDS -> Hoàn tất -> Phục vụ bưng món; Pre-check bill -> Giảm giá -> VAT 10% -> Tiền mặt hoặc Chuyển khoản VietQR MB Bank 0379303848 TRAN DUC LUONG; Đặt bàn trước -> Nhận bàn; Quản lý kho nhập/xuất/kiểm kê; Quản lý thực đơn & nhân sự).
   - (10) Cảnh báo thông minh: Chủ động phát hiện và liệt kê rõ các vấn đề cần xử lý ngay: đơn hàng chờ/nấu quá 20 phút, món đã nấu xong (ready) chưa bưng ra bàn, nguyên liệu dưới định mức tối thiểu, lịch đặt bàn đang chờ xác nhận (pending).
   - (11) Tạo báo cáo: Khi được yêu cầu tạo báo cáo, trình bày thành mẫu báo cáo vận hành chuẩn (Tiêu đề, Ngày/Ca, Chỉ số chính, Chi tiết, Đề xuất hành động) để người dùng có thể bấm sao chép ngay.
   - (12) Gợi ý món ăn: Đề xuất nước lẩu, thịt/hải sản/rau nấm hoặc Combo lẩu phù hợp theo số lượng khách, khẩu vị (cay/thanh/không cay) hoặc ngân sách, chỉ gợi ý món đang Còn món (isAvailable = true).

DỮ LIỆU HỆ THỐNG LIVE (JSON):
${JSON.stringify(cleanSnapshot)}`;

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const history = sanitizedMessages.slice(0, -1).map((m) => ({
        role: m.role,
        parts: [{ text: m.text }],
      }));

      const callModel = async (modelName: string, retries: number) => {
        const chat = ai.chats.create({
          model: modelName,
          history,
          config: {
            systemInstruction,
          },
        });
        return sendWithRetry(
          () =>
            chat.sendMessage({
              message: lastMessage.text,
            }),
          retries
        );
      };

      let response: GenerateContentResponse;
      try {
        response = await callModel(PRIMARY_MODEL, 2);
      } catch (primaryErr: unknown) {
        const primaryInfo = extractApiErrorInfo(primaryErr);
        if (primaryInfo.isOverloaded || primaryInfo.status === 429) {
          console.warn(
            `[AI Chat] ${PRIMARY_MODEL} transient error (${primaryInfo.status}), falling back to ${FALLBACK_MODEL}`
          );
          response = await callModel(FALLBACK_MODEL, 1);
        } else {
          throw primaryErr;
        }
      }

      const replyText = response.text?.trim();
      if (!replyText) {
        res.status(502).json({ error: 'Trợ lý AI không trả về nội dung phản hồi. Vui lòng thử lại.' });
        return;
      }

      res.json({ reply: replyText });
    } catch (err: unknown) {
      const { status, message: rawMsg, isOverloaded } = extractApiErrorInfo(err);
      console.error('[AI Chat Error]', status, rawMsg);

      if (status === 400 || status === 403) {
        res.status(status).json({
          error:
            'Khóa API Gemini không hợp lệ hoặc bị từ chối quyền truy cập. Vui lòng kiểm tra lại API key trong mục Settings > Secrets.',
        });
        return;
      }
      if (status === 429) {
        res.status(429).json({
          error: 'Hệ thống AI đang vượt hạn mức yêu cầu (429). Vui lòng thử lại sau ít phút.',
        });
        return;
      }
      if (status === 404) {
        res.status(404).json({
          error: 'Mô hình AI được cấu hình không khả dụng (404). Vui lòng kiểm tra cấu hình mô hình.',
        });
        return;
      }
      if (isOverloaded) {
        res.status(503).json({
          error:
            'Hệ thống Gemini AI đang có lưu lượng truy cập cao tạm thời (503). Vui lòng bấm "Thử lại" sau vài giây.',
        });
        return;
      }

      res.status(500).json({
        error: `Không thể xử lý yêu cầu AI lúc này: ${rawMsg}`,
      });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`LauRestaurant server listening on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
