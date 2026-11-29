# LauRestaurant – Hệ Thống Quản Lý Nhà Hàng Lẩu

Ứng dụng web quản lý vận hành nhà hàng lẩu theo thời gian thực dành cho 3 vai trò: **Quản lý (Admin)**, **Nhân viên (Phục vụ / Thu ngân)** và **Đầu bếp (KDS)**, tích hợp trợ lý AI Gemini.

---

## Tài khoản & Mật khẩu mặc định

Hệ thống sử dụng cơ chế đăng nhập theo tài khoản và mật khẩu thực tế (lưu trữ và quản lý trong `src/data/mockData.ts` và `localStorage`). Dưới đây là danh sách các tài khoản mặc định theo từng quyền:

| Vai trò | Tên đăng nhập (`username`) | Mật khẩu (`password`) | Họ và tên | Email | Số điện thoại |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Quản lý (Admin)** | `admin` | `123` | Nguyễn Văn Quản Lý | `admin@laurestaurant.vn` | `0901234567` |
| **Nhân viên (Staff)** | `staff1` | `123` | Trần Thị Phục Vụ | `staff@laurestaurant.vn` | `0912345678` |
| **Đầu bếp (Chef)** | `chef1` | `123` | Lê Văn Đầu Bếp | `chef@laurestaurant.vn` | `0923456789` |

> **Lưu ý về tài khoản:**
> - Hệ thống chỉ hỗ trợ đăng nhập trực tiếp, không cho phép tự đăng ký ở màn hình đăng nhập.
> - Tài khoản mới (**Quản lý**, **Nhân viên**, **Đầu bếp**) được tạo và cấp bởi Admin trong mục **Quản lý người dùng**.

---

## Phân quyền chức năng chính

1. **Quản lý (Admin)**
   - Tổng quan hoạt động nhà hàng, cảnh báo tồn kho & lịch đặt bàn.
   - Quản lý danh mục và thực đơn món ăn / combo lẩu.
   - Quản lý sơ đồ khu vực và bàn ăn.
   - Quản lý kho nguyên vật liệu (nhập kho, xuất kho, kiểm kê, lịch sử giao dịch).
   - Quản lý người dùng & ca trực nhân viên.
   - Báo cáo doanh thu theo ngày/tháng/năm và phương thức thanh toán.

2. **Nhân viên (Phục vụ / Thu ngân)**
   - Xem sơ đồ bàn thời gian thực (hỗ trợ quy tắc giữ bàn trước giờ hẹn **60 phút** — trước khung giờ giữ bàn, bàn vẫn cho khách vãng lai sử dụng bình thường).
   - Mở bàn, tạo order, gọi thêm món và gửi bếp.
   - Quản lý lịch đặt bàn trước và nhận bàn (check-in) chuyển thành order.
   - Thanh toán & lập hóa đơn (Tiền mặt hoặc Chuyển khoản VietQR MB Bank).
   - Tra cứu lịch sử order và hóa đơn.

3. **Đầu bếp (KDS)**
   - Màn hình điều phối bếp theo thời gian thực (Chờ chế biến -> Đang chế biến -> Hoàn tất).
   - Cập nhật trạng thái tạm hết món / mở bán lại.
   - Tra cứu tồn kho nguyên vật liệu.

4. **Trợ lý AI LauRestaurant**
   - Nút **Trợ lý AI** ở góc dưới bên phải hỗ trợ tra cứu món ăn, bàn ăn, đơn hàng, tồn kho, gợi ý nhập hàng, thống kê doanh thu, phân tích kinh doanh, ca trực nhân viên, cảnh báo thông minh và gợi ý combo.

