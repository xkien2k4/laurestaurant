import React, { useMemo, useState, useRef, useEffect } from 'react';
import { useRestaurant } from '../context/RestaurantContext';
import { formatHoldStartTime, getEffectiveTableInfo } from '../utils/tableAvailability';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  createdAt: string;
  isError?: boolean;
}

interface QuickPrompt {
  id: number;
  label: string;
  prompt: string;
}

const QUICK_PROMPTS: QuickPrompt[] = [
  {
    id: 1,
    label: 'Tra cứu món ăn',
    prompt: 'Tra cứu thực đơn hiện có, giá bán, thành phần chính và các món đang tạm hết món.',
  },
  {
    id: 2,
    label: 'Tra cứu bàn ăn',
    prompt: 'Kiểm tra tình trạng bàn trống, bàn đang có khách và bàn đã đặt theo từng khu vực.',
  },
  {
    id: 3,
    label: 'Tra cứu đơn hàng',
    prompt: 'Kiểm tra chi tiết các đơn hàng đang hoạt động và tiến độ chế biến của bếp.',
  },
  {
    id: 4,
    label: 'Tồn kho nguyên liệu',
    prompt: 'Tra cứu tồn kho nguyên liệu hiện tại và cảnh báo các nguyên liệu sắp hết hoặc dưới định mức.',
  },
  {
    id: 5,
    label: 'Gợi ý nhập hàng',
    prompt: 'Đề xuất danh sách nguyên liệu cần nhập hàng dựa trên tồn kho, mức tối thiểu, xuất hủy và nhu cầu gọi món.',
  },
  {
    id: 6,
    label: 'Thống kê doanh thu',
    prompt: 'Tổng hợp thống kê doanh thu theo ngày hôm nay, tháng này và năm nay.',
  },
  {
    id: 7,
    label: 'Phân tích kinh doanh',
    prompt: 'Phân tích món ăn bán chạy nhất, món ít được gọi và gợi ý tối ưu thực đơn.',
  },
  {
    id: 8,
    label: 'Lịch trực nhân viên',
    prompt: 'Tra cứu lịch làm việc, ca trực hôm nay, ngày mai và thông tin nhân sự theo quyền hạn của tôi.',
  },
  {
    id: 9,
    label: 'Hỗ trợ nghiệp vụ',
    prompt: 'Hướng dẫn ngắn gọn quy trình thao tác các chức năng chính dành cho vai trò của tôi trong LauRestaurant.',
  },
  {
    id: 10,
    label: 'Cảnh báo thông minh',
    prompt: 'Kiểm tra toàn bộ cảnh báo thông minh hiện tại: đơn hàng chậm, món chờ bưng, nguyên liệu thiếu và lịch đặt bàn.',
  },
  {
    id: 11,
    label: 'Tạo báo cáo',
    prompt: 'Tạo báo cáo tổng hợp tình hình vận hành nhà hàng hôm nay thật rõ ràng để tôi sao chép gửi quản lý.',
  },
  {
    id: 12,
    label: 'Gợi ý món ăn',
    prompt: 'Gợi ý giúp tôi nước lẩu, combo và các món ăn kèm phù hợp cho bàn 4 khách (ngân sách vừa phải, có người ăn ít cay).',
  },
];

function renderBoldSegments(line: string, keyPrefix: string): React.ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={`${keyPrefix}_${idx}`} className="font-semibold text-stone-950">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={`${keyPrefix}_${idx}`}>{part}</React.Fragment>;
  });
}

function FormattedMessageText({ text }: { text: string }) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed">
      {lines.map((rawLine, index) => {
        const line = rawLine.trimEnd();
        if (!line.trim()) {
          return <div key={index} className="h-1" />;
        }
        const trimmed = line.trim();
        if (trimmed.startsWith('### ') || trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
          const heading = trimmed.replace(/^#+\s+/, '');
          return (
            <div key={index} className="font-bold text-stone-900 pt-1">
              {renderBoldSegments(heading, `h_${index}`)}
            </div>
          );
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
          const content = trimmed.slice(2);
          return (
            <div key={index} className="flex items-start gap-2 pl-1">
              <span className="text-red-700 font-bold select-none">-</span>
              <span className="flex-1">{renderBoldSegments(content, `b_${index}`)}</span>
            </div>
          );
        }
        return (
          <div key={index}>{renderBoldSegments(line, `p_${index}`)}</div>
        );
      })}
    </div>
  );
}

export const AIChatbot: React.FC = () => {
  const {
    currentUser,
    users,
    categories,
    menuItems,
    areas,
    tables,
    reservations,
    orders,
    invoices,
    ingredients,
    transactions,
    shifts,
    nowMs,
    notify,
  } = useRestaurant();

  const [isOpen, setIsOpen] = useState(false);
  const [showQuickGrid, setShowQuickGrid] = useState(true);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome',
      role: 'model',
      text: 'Xin chào! Tôi là **Trợ lý AI LauRestaurant**. Bạn có thể chọn nhanh một tác vụ bên trên hoặc nhập câu hỏi về thực đơn, bàn ăn, đơn hàng, tồn kho, gợi ý nhập hàng, doanh thu, ca trực hay tạo báo cáo.',
      createdAt: new Date().toISOString(),
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isOpen, isLoading]);

  // Live Smart Alerts (Task #10)
  const smartAlerts = useMemo(() => {
    const now = Date.now();
    const delayedOrders = orders.filter(
      (o) =>
        o.status !== 'completed' &&
        o.status !== 'cancelled' &&
        now - new Date(o.createdAt).getTime() >= 20 * 60 * 1000
    );
    const readyItemsCount = orders
      .filter((o) => o.status !== 'completed' && o.status !== 'cancelled')
      .reduce((acc, o) => acc + o.items.filter((it) => it.status === 'ready').length, 0);
    const lowStockIngredients = ingredients.filter((i) => i.stockQuantity <= i.minStockQuantity);
    const pendingReservations = reservations.filter((r) => r.status === 'pending');

    return {
      delayedOrders: delayedOrders.map((o) => ({
        orderId: o.id,
        tableName: o.tableName,
        minutesElapsed: Math.round((now - new Date(o.createdAt).getTime()) / 60000),
      })),
      readyItemsCount,
      lowStockIngredients: lowStockIngredients.map((i) => ({
        name: i.name,
        stockQuantity: i.stockQuantity,
        minStockQuantity: i.minStockQuantity,
        unit: i.unit,
      })),
      pendingReservationsCount: pendingReservations.length,
      totalAlertCount:
        delayedOrders.length +
        (readyItemsCount > 0 ? 1 : 0) +
        lowStockIngredients.length +
        pendingReservations.length,
    };
  }, [orders, ingredients, reservations]);

  // Role-scoped Context Snapshot (never passes passwords)
  const buildRoleScopedSnapshot = () => {
    const role = currentUser?.role || 'staff';
    const now = new Date();
    const todayIso = now.toISOString().split('T')[0];
    const currentMonth = todayIso.slice(0, 7);
    const currentYear = todayIso.slice(0, 4);

    // Dish popularity aggregation from orders + invoices
    const dishStatsMap: Record<string, { name: string; quantitySold: number; revenue: number }> = {};
    for (const mi of menuItems) {
      dishStatsMap[mi.id] = { name: mi.name, quantitySold: 0, revenue: 0 };
    }
    for (const ord of orders) {
      if (ord.status === 'cancelled') continue;
      for (const item of ord.items) {
        if (!dishStatsMap[item.menuItemId]) {
          dishStatsMap[item.menuItemId] = { name: item.menuItemName, quantitySold: 0, revenue: 0 };
        }
        dishStatsMap[item.menuItemId].quantitySold += item.quantity;
        dishStatsMap[item.menuItemId].revenue += item.price * item.quantity;
      }
    }
    const dishPerformance = Object.values(dishStatsMap).sort((a, b) => b.quantitySold - a.quantitySold);

    // Revenue aggregation (admin & staff only; chef does not receive financial details)
    const paidInvoices = invoices.filter((inv) => inv.status === 'paid');
    const revenueSummary =
      role === 'chef'
        ? undefined
        : {
            todayRevenue: paidInvoices
              .filter((inv) => inv.createdAt.startsWith(todayIso))
              .reduce((s, inv) => s + inv.totalAmount, 0),
            monthRevenue: paidInvoices
              .filter((inv) => inv.createdAt.startsWith(currentMonth))
              .reduce((s, inv) => s + inv.totalAmount, 0),
            yearRevenue: paidInvoices
              .filter((inv) => inv.createdAt.startsWith(currentYear))
              .reduce((s, inv) => s + inv.totalAmount, 0),
            paidInvoicesCount: paidInvoices.length,
            cashRevenue: paidInvoices
              .filter((inv) => inv.paymentMethod === 'cash')
              .reduce((s, inv) => s + inv.totalAmount, 0),
            transferQrRevenue: paidInvoices
              .filter((inv) => inv.paymentMethod === 'transfer')
              .reduce((s, inv) => s + inv.totalAmount, 0),
          };

    // Staff directory scoped by role (strictly strip passwords in all cases)
    const scopedStaff = users.map((u) => {
      if (role === 'admin') {
        return {
          id: u.id,
          username: u.username,
          fullName: u.fullName,
          role: u.role,
          phone: u.phone || 'Chưa cập nhật',
          email: u.email || 'Chưa cập nhật',
          status: u.status,
          createdAt: u.createdAt,
        };
      }
      return {
        id: u.id,
        fullName: u.fullName,
        role: u.role,
        status: u.status,
      };
    });

    return {
      role,
      currentUser: currentUser
        ? {
            id: currentUser.id,
            fullName: currentUser.fullName,
            role: currentUser.role,
          }
        : null,
      categories: categories.map((c) => ({
        id: c.id,
        name: c.name,
        isHidden: c.isHidden,
      })),
      menuItems: menuItems.map((m) => ({
        id: m.id,
        categoryId: m.categoryId,
        name: m.name,
        price: m.price,
        unit: m.unit,
        description: m.description,
        isAvailable: m.isAvailable,
        isCombo: !!m.isCombo,
      })),
      areas: areas.map((a) => ({
        id: a.id,
        name: a.name,
        isHidden: a.isHidden,
      })),
      tables: tables.map((t) => {
        const info = getEffectiveTableInfo(t, orders, reservations, nowMs);
        return {
          id: t.id,
          areaId: t.areaId,
          name: t.name,
          seats: t.seats,
          status: info.effectiveStatus,
          nextReservationTime: info.nextUpcomingReservation
            ? `${info.nextUpcomingReservation.reservation.time} (giữ bàn từ ${formatHoldStartTime(
                info.nextUpcomingReservation.holdStartMs
              )}, trước đó vẫn phục vụ khách vãng lai)`
            : undefined,
          holdingReservation: info.holdingReservation
            ? `${info.holdingReservation.reservation.customerName} lúc ${info.holdingReservation.reservation.time}`
            : undefined,
          hasWalkInConflict: info.hasWalkInConflict,
        };
      }),
      reservations:
        role === 'chef'
          ? reservations.map((r) => ({
              date: r.date,
              time: r.time,
              guestCount: r.guestCount,
              status: r.status,
              note: r.note,
            }))
          : reservations,
      orders: orders.map((o) => ({
        id: o.id,
        tableName: o.tableName,
        staffName: o.staffName,
        guestCount: o.guestCount,
        status: o.status,
        totalAmount: role === 'chef' ? undefined : o.totalAmount,
        createdAt: o.createdAt,
        note: o.note,
        items: o.items.map((it) => ({
          menuItemName: it.menuItemName,
          quantity: it.quantity,
          status: it.status,
          note: it.note,
          price: role === 'chef' ? undefined : it.price,
        })),
      })),
      ingredients,
      recentTransactions: transactions.slice(0, 30),
      dishPerformance,
      revenueSummary,
      invoices: role === 'admin' ? paidInvoices.slice(0, 30) : role === 'staff' ? paidInvoices.slice(0, 15) : undefined,
      staffList: scopedStaff,
      shifts,
      alerts: smartAlerts,
    };
  };

  const sendMessage = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: 'u_' + Date.now(),
      role: 'user',
      text: trimmed,
      createdAt: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setIsLoading(true);

    try {
      const apiMessages = nextHistory
        .filter((m) => m.id !== 'welcome' && !m.isError)
        .slice(-20)
        .map((m) => ({
          role: m.role,
          text: m.text,
        }));

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: apiMessages,
          contextSnapshot: buildRoleScopedSnapshot(),
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        const errMsg = data.error || 'Không thể nhận phản hồi từ trợ lý AI.';
        setMessages((prev) => [
          ...prev,
          {
            id: 'err_' + Date.now(),
            role: 'model',
            text: errMsg,
            createdAt: new Date().toISOString(),
            isError: true,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: 'm_' + Date.now(),
          role: 'model',
          text: data.reply!,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: 'err_' + Date.now(),
          role: 'model',
          text: 'Lỗi kết nối tới máy chủ AI. Vui lòng kiểm tra kết nối mạng và thử lại.',
          createdAt: new Date().toISOString(),
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleRetryError = async (errMsgId: string) => {
    if (isLoading) return;
    const errIndex = messages.findIndex((m) => m.id === errMsgId);
    if (errIndex <= 0) return;

    let lastUserText = '';
    for (let i = errIndex - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        lastUserText = messages[i].text;
        break;
      }
    }
    if (!lastUserText) return;

    const cleanedHistory = messages.filter((m) => m.id !== errMsgId);
    setMessages(cleanedHistory);
    setIsLoading(true);

    try {
      const apiMessages = cleanedHistory
        .filter((m) => m.id !== 'welcome' && !m.isError)
        .slice(-20)
        .map((m) => ({
          role: m.role,
          text: m.text,
        }));

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: apiMessages,
          contextSnapshot: buildRoleScopedSnapshot(),
        }),
      });

      const data = (await res.json()) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) {
        const errMsg = data.error || 'Không thể nhận phản hồi từ trợ lý AI.';
        setMessages((prev) => [
          ...prev,
          {
            id: 'err_' + Date.now(),
            role: 'model',
            text: errMsg,
            createdAt: new Date().toISOString(),
            isError: true,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: 'm_' + Date.now(),
          role: 'model',
          text: data.reply!,
          createdAt: new Date().toISOString(),
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: 'err_' + Date.now(),
          role: 'model',
          text: 'Lỗi kết nối tới máy chủ AI. Vui lòng kiểm tra kết nối mạng và thử lại.',
          createdAt: new Date().toISOString(),
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      notify('Đã sao chép nội dung vào khay nhớ tạm.', 'success');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      notify('Không thể sao chép tự động trên trình duyệt này.', 'error');
    }
  };

  const handleResetChat = () => {
    setMessages([
      {
        id: 'welcome',
        role: 'model',
        text: 'Đã làm mới cuộc hội thoại. Hãy chọn tác vụ hoặc đặt câu hỏi mới cho **Trợ lý AI LauRestaurant**.',
        createdAt: new Date().toISOString(),
      },
    ]);
  };

  const roleDisplayName =
    currentUser?.role === 'admin'
      ? 'Quản lý (Admin)'
      : currentUser?.role === 'chef'
      ? 'Đầu bếp'
      : 'Nhân viên';

  return (
    <>
      {/* Floating AI Chatbot Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="fixed bottom-5 right-5 z-40 flex items-center gap-2.5 bg-red-700 hover:bg-red-600 text-white pl-2.5 pr-4 py-2.5 rounded-2xl shadow-xl border border-red-800/30 transition cursor-pointer"
        aria-label="Mở Trợ lý AI LauRestaurant"
      >
        <img
          src="/assets/images/logo.png"
          alt="LauRestaurant AI"
          className="w-8 h-8 rounded-xl object-contain bg-white p-0.5"
        />
        <div className="text-left leading-tight">
          <div className="text-xs font-bold">Trợ lý AI</div>
          <div className="text-[10px] text-amber-100">Hỗ trợ 12 nghiệp vụ</div>
        </div>
        {smartAlerts.totalAlertCount > 0 && (
          <span className="ml-1 px-1.5 py-0.5 rounded-md bg-amber-400 text-stone-950 text-[11px] font-bold">
            {smartAlerts.totalAlertCount}
          </span>
        )}
      </button>

      {/* AI Chatbot Drawer */}
      {isOpen && (
        <div className="fixed bottom-20 right-4 sm:right-5 z-50 w-[calc(100vw-2rem)] sm:w-[460px] h-[78vh] max-h-[680px] bg-white border border-stone-200 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="bg-gradient-to-r from-red-700 to-red-600 text-white px-4 py-3 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src="/assets/images/logo.png"
                alt="LauRestaurant"
                className="w-9 h-9 rounded-xl object-contain bg-white p-0.5 shrink-0"
              />
              <div className="min-w-0">
                <h2 className="text-sm font-bold truncate">Trợ lý AI LauRestaurant</h2>
                <p className="text-[11px] text-red-100 truncate">
                  Quyền hạn: {roleDisplayName}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowQuickGrid((prev) => !prev)}
                className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-medium transition"
              >
                {showQuickGrid ? 'Ẩn gợi ý' : '12 tác vụ'}
              </button>
              <button
                type="button"
                onClick={handleResetChat}
                className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-medium transition"
              >
                Mới
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-[11px] font-semibold transition"
              >
                Đóng
              </button>
            </div>
          </div>

          {/* Smart Alerts Banner (Task #10) */}
          {smartAlerts.totalAlertCount > 0 && (
            <div className="bg-amber-50 border-b border-amber-200 px-3.5 py-2 flex items-center justify-between gap-2 shrink-0">
              <div className="text-[11px] text-amber-900 leading-snug">
                <span className="font-bold">Cảnh báo ({smartAlerts.totalAlertCount}):</span>{' '}
                {smartAlerts.lowStockIngredients.length > 0 && `${smartAlerts.lowStockIngredients.length} nguyên liệu sắp hết`}
                {smartAlerts.delayedOrders.length > 0 &&
                  `${smartAlerts.lowStockIngredients.length > 0 ? ', ' : ''}${smartAlerts.delayedOrders.length} đơn quá 20 phút`}
                {smartAlerts.readyItemsCount > 0 &&
                  `${smartAlerts.lowStockIngredients.length > 0 || smartAlerts.delayedOrders.length > 0 ? ', ' : ''}${smartAlerts.readyItemsCount} món chờ bưng`}
                {smartAlerts.pendingReservationsCount > 0 &&
                  `${
                    smartAlerts.lowStockIngredients.length > 0 ||
                    smartAlerts.delayedOrders.length > 0 ||
                    smartAlerts.readyItemsCount > 0
                      ? ', '
                      : ''
                  }${smartAlerts.pendingReservationsCount} đặt bàn chờ duyệt`}
              </div>
              <button
                type="button"
                disabled={isLoading}
                onClick={() =>
                  sendMessage(
                    'Phân tích chi tiết các cảnh báo thông minh hiện tại (đơn chậm, món chờ bưng, thiếu nguyên liệu, đặt bàn) và đề xuất phương án xử lý ưu tiên.'
                  )
                }
                className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-[11px] font-semibold shrink-0 transition disabled:opacity-50"
              >
                Xử lý ngay
              </button>
            </div>
          )}

          {/* 12 Operational Quick-Action Chips */}
          {showQuickGrid && (
            <div className="bg-[#faf8f5] border-b border-stone-200 px-3 py-2.5 shrink-0">
              <div className="text-[11px] font-semibold text-stone-500 mb-1.5">
                Chọn nhanh 12 tác vụ hỗ trợ:
              </div>
              <div className="grid grid-cols-3 gap-1.5 max-h-36 overflow-y-auto">
                {QUICK_PROMPTS.map((qp) => (
                  <button
                    key={qp.id}
                    type="button"
                    disabled={isLoading}
                    onClick={() => sendMessage(qp.prompt)}
                    className="text-left px-2 py-1.5 rounded-lg bg-white hover:bg-red-50 border border-stone-200 hover:border-red-300 text-[11px] font-medium text-stone-800 hover:text-red-700 transition truncate disabled:opacity-50"
                    title={qp.prompt}
                  >
                    {qp.id}. {qp.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Messages Area */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-[#faf8f5]">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
                  <div
                    className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 shadow-sm ${
                      isUser
                        ? 'bg-red-700 text-white rounded-br-sm'
                        : msg.isError
                        ? 'bg-red-50 border border-red-200 text-red-800 rounded-bl-sm'
                        : 'bg-white border border-stone-200 text-stone-800 rounded-bl-sm'
                    }`}
                  >
                    {isUser ? (
                      <div className="text-[13px] leading-relaxed whitespace-pre-wrap">{msg.text}</div>
                    ) : (
                      <FormattedMessageText text={msg.text} />
                    )}
                  </div>
                  {!isUser && !msg.isError && msg.id !== 'welcome' && (
                    <button
                      type="button"
                      onClick={() => handleCopy(msg.id, msg.text)}
                      className="mt-1 px-2 py-0.5 rounded bg-stone-200/70 hover:bg-stone-200 text-stone-600 text-[10px] font-medium transition"
                    >
                      {copiedId === msg.id ? 'Đã sao chép' : 'Sao chép nội dung'}
                    </button>
                  )}
                  {!isUser && msg.isError && (
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => handleRetryError(msg.id)}
                      className="mt-1 px-2.5 py-0.5 rounded bg-red-100 hover:bg-red-200 text-red-800 text-[10px] font-semibold transition disabled:opacity-50"
                    >
                      Thử lại
                    </button>
                  )}
                </div>
              );
            })}

            {isLoading && (
              <div className="flex items-start">
                <div className="bg-white border border-stone-200 rounded-2xl rounded-bl-sm px-3.5 py-2.5 shadow-sm text-xs text-stone-500">
                  Trợ lý AI đang phân tích dữ liệu nhà hàng...
                </div>
              </div>
            )}
          </div>

          {/* Input Bar */}
          <form onSubmit={handleSubmit} className="p-3 bg-white border-t border-stone-200 flex items-center gap-2 shrink-0">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isLoading}
              placeholder="Hỏi về món ăn, bàn, kho, nhập hàng, doanh thu..."
              className="flex-1 bg-stone-50 border border-stone-300 rounded-xl px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-red-600 focus:bg-white disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isLoading || !input.trim()}
              className="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-600 disabled:bg-stone-300 text-white text-sm font-semibold transition shrink-0"
            >
              Gửi
            </button>
          </form>
        </div>
      )}
    </>
  );
};
