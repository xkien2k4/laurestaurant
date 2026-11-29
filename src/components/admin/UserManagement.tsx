import React, { useState } from 'react';
import { useRestaurant } from '../../context/RestaurantContext';
import { ShiftStatus, User, UserRole } from '../../types';

export const UserManagement: React.FC = () => {
  const { users, currentUser, shifts, register, updateUser, deleteUser, toggleLockUser, addShift, updateShiftStatus, deleteShift } =
    useRestaurant();
  const [activeSubTab, setActiveSubTab] = useState<'users' | 'shifts'>('users');
  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  // Shift Form State
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [shiftUserId, setShiftUserId] = useState('');
  const [shiftDate, setShiftDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [shiftName, setShiftName] = useState('Ca sáng (09:00 - 14:30)');
  const [shiftStation, setShiftStation] = useState('Tầng 1 (Sảnh chính)');
  const [shiftNote, setShiftNote] = useState('');
  const [shiftFilterDate, setShiftFilterDate] = useState('');

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<UserRole>('staff');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');

  // Detail Modal
  const [detailUser, setDetailUser] = useState<User | null>(null);

  // Confirm Delete Modal
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null);

  const handleOpenModal = (user?: User) => {
    setError('');
    if (user) {
      setEditingUser(user);
      setUsername(user.username);
      setPassword('');
      setFullName(user.fullName);
      setRole(user.role);
      setPhone(user.phone || '');
      setEmail(user.email || '');
    } else {
      setEditingUser(null);
      setUsername('');
      setPassword('');
      setFullName('');
      setRole('staff');
      setPhone('');
      setEmail('');
    }
    setShowModal(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!fullName.trim()) {
      setError('Họ và tên không được để trống.');
      return;
    }
    if (editingUser) {
      const res = updateUser({
        ...editingUser,
        fullName: fullName.trim(),
        password: password.trim() ? password : editingUser.password,
        role,
        phone: phone.trim(),
        email: email.trim(),
      });
      if (res.success) {
        setShowModal(false);
      } else {
        setError(res.message);
      }
    } else {
      const res = register(username, password, fullName, role, phone, email, true);
      if (res.success) {
        setShowModal(false);
      } else {
        setError(res.message);
      }
    }
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    deleteUser(deleteTarget.id);
    setDeleteTarget(null);
  };

  const getRoleBadge = (r: UserRole) => {
    switch (r) {
      case 'admin':
        return (
          <span className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
            Quản lý
          </span>
        );
      case 'staff':
        return (
          <span className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            Nhân viên
          </span>
        );
      case 'chef':
        return (
          <span className="inline-block px-2.5 py-1 rounded-full text-xs font-semibold bg-orange-50 text-orange-700 border border-orange-200">
            Đầu bếp
          </span>
        );
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.username.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const handleCreateShift = (e: React.FormEvent) => {
    e.preventDefault();
    const selectedUser = users.find((u) => u.id === shiftUserId);
    if (!selectedUser) return;
    const res = addShift({
      userId: selectedUser.id,
      staffName: selectedUser.fullName,
      role: selectedUser.role,
      date: shiftDate,
      shiftName,
      station: shiftStation.trim() || 'Khu vực chung',
      status: 'scheduled',
      note: shiftNote.trim() || undefined,
    });
    if (res.success) {
      setShowShiftModal(false);
      setShiftNote('');
    }
  };

  const getShiftStatusLabel = (s: ShiftStatus) => {
    switch (s) {
      case 'working':
        return { label: 'Đang trực', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
      case 'scheduled':
        return { label: 'Đã xếp lịch', cls: 'bg-amber-50 text-amber-700 border-amber-200' };
      case 'completed':
        return { label: 'Hoàn thành', cls: 'bg-stone-100 text-stone-700 border-stone-200' };
      case 'off':
        return { label: 'Nghỉ phép', cls: 'bg-red-50 text-red-700 border-red-200' };
    }
  };

  const filteredShifts = shifts
    .filter((s) => (!shiftFilterDate || s.date === shiftFilterDate) && (roleFilter === 'all' || s.role === roleFilter))
    .sort((a, b) => a.date.localeCompare(b.date));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Quản lý nhân sự & Ca trực</h1>
          <p className="text-stone-500 text-sm">Phân quyền tài khoản và điều phối lịch làm việc nhân viên</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="bg-white border border-stone-200 p-1 rounded-xl flex gap-1 shadow-sm">
            <button
              onClick={() => setActiveSubTab('users')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeSubTab === 'users' ? 'bg-red-700 text-white' : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              Tài khoản ({users.length})
            </button>
            <button
              onClick={() => setActiveSubTab('shifts')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeSubTab === 'shifts' ? 'bg-red-700 text-white' : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              Lịch làm việc ({shifts.length})
            </button>
          </div>
          {activeSubTab === 'users' ? (
            <button
              onClick={() => handleOpenModal()}
              className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-xl font-medium text-sm shadow-sm transition"
            >
              + Thêm tài khoản mới
            </button>
          ) : (
            <button
              onClick={() => {
                setShiftUserId(users[0]?.id || '');
                setShowShiftModal(true);
              }}
              className="bg-red-700 hover:bg-red-600 text-white px-4 py-2 rounded-xl font-medium text-sm shadow-sm transition"
            >
              + Xếp ca trực mới
            </button>
          )}
        </div>
      </div>

      {activeSubTab === 'users' && (
        <>

      <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="w-full sm:w-80">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm kiếm theo tên hoặc username..."
            className="w-full bg-stone-50 border border-stone-300 rounded-xl px-4 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-blue-600 focus:bg-white"
          />
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <span className="text-xs text-stone-500">Vai trò:</span>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-blue-600 focus:bg-white"
          >
            <option value="all">Tất cả vai trò</option>
            <option value="admin">Quản lý (Admin)</option>
            <option value="staff">Nhân viên (Staff)</option>
            <option value="chef">Đầu bếp (Chef)</option>
          </select>
        </div>
      </div>

      <div className="bg-white border border-stone-200 rounded-2xl overflow-x-auto shadow-sm">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-stone-200 text-stone-500 text-xs uppercase tracking-wider bg-stone-50">
              <th className="p-4">Họ và tên</th>
              <th className="p-4">Tên đăng nhập</th>
              <th className="p-4">Vai trò</th>
              <th className="p-4">Liên hệ</th>
              <th className="p-4">Trạng thái</th>
              <th className="p-4 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200 text-sm">
            {filteredUsers.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-8 text-center text-stone-500 text-xs">
                  Không tìm thấy tài khoản nào phù hợp.
                </td>
              </tr>
            ) : (
              filteredUsers.map((user) => (
                <tr key={user.id} className="hover:bg-stone-50 transition">
                  <td className="p-4 font-semibold text-stone-900">
                    {user.fullName}
                    {currentUser?.id === user.id && (
                      <span className="ml-2 text-[10px] px-2 py-0.5 rounded bg-stone-100 text-stone-600 border border-stone-200">
                        Đang đăng nhập
                      </span>
                    )}
                  </td>
                  <td className="p-4 text-stone-600 font-mono text-xs">{user.username}</td>
                  <td className="p-4">{getRoleBadge(user.role)}</td>
                  <td className="p-4 text-stone-600 text-xs">
                    <div>{user.phone || 'Chưa có SĐT'}</div>
                    <div className="text-stone-400">{user.email || ''}</div>
                  </td>
                  <td className="p-4">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                        user.status === 'active'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-red-50 text-red-700 border border-red-200'
                      }`}
                    >
                      {user.status === 'active' ? 'Hoạt động' : 'Đã khóa'}
                    </span>
                  </td>
                  <td className="p-4 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      onClick={() => setDetailUser(user)}
                      className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition"
                    >
                      Chi tiết
                    </button>
                    <button
                      onClick={() => toggleLockUser(user.id)}
                      className={`px-2.5 py-1 rounded-lg border text-xs font-medium transition ${
                        user.status === 'active'
                          ? 'bg-white text-amber-700 border-amber-300 hover:bg-amber-50'
                          : 'bg-white text-emerald-700 border-emerald-300 hover:bg-emerald-50'
                      }`}
                    >
                      {user.status === 'active' ? 'Khóa' : 'Mở khóa'}
                    </button>
                    <button
                      onClick={() => handleOpenModal(user)}
                      className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium transition"
                    >
                      Sửa
                    </button>
                    <button
                      onClick={() => setDeleteTarget(user)}
                      className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-red-50 text-stone-600 hover:text-red-700 text-xs font-medium transition"
                    >
                      Xóa
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
        </>
      )}

      {activeSubTab === 'shifts' && (
        <div className="space-y-4">
          <div className="bg-white border border-stone-200 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3 w-full sm:w-auto">
              <span className="text-xs font-medium text-stone-600">Lọc theo ngày:</span>
              <input
                type="date"
                value={shiftFilterDate}
                onChange={(e) => setShiftFilterDate(e.target.value)}
                className="bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-red-600"
              />
              {shiftFilterDate && (
                <button
                  onClick={() => setShiftFilterDate('')}
                  className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium"
                >
                  Tất cả ngày
                </button>
              )}
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <span className="text-xs text-stone-500">Bộ phận:</span>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-red-600"
              >
                <option value="all">Tất cả bộ phận</option>
                <option value="admin">Quản lý</option>
                <option value="staff">Phục vụ / Thu ngân</option>
                <option value="chef">Bếp</option>
              </select>
            </div>
          </div>

          <div className="bg-white border border-stone-200 rounded-2xl overflow-x-auto shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-200 text-stone-500 text-xs uppercase tracking-wider bg-stone-50">
                  <th className="p-4">Ngày trực</th>
                  <th className="p-4">Nhân viên</th>
                  <th className="p-4">Vai trò</th>
                  <th className="p-4">Ca làm việc</th>
                  <th className="p-4">Vị trí / Khu vực</th>
                  <th className="p-4">Trạng thái</th>
                  <th className="p-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 text-sm">
                {filteredShifts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-stone-500 text-xs">
                      Chưa có ca trực nào khớp bộ lọc.
                    </td>
                  </tr>
                ) : (
                  filteredShifts.map((sh) => {
                    const st = getShiftStatusLabel(sh.status);
                    return (
                      <tr key={sh.id} className="hover:bg-stone-50 transition">
                        <td className="p-4 font-mono text-xs text-stone-800">{sh.date}</td>
                        <td className="p-4">
                          <div className="font-semibold text-stone-900">{sh.staffName}</div>
                          {sh.note && <div className="text-xs text-stone-500 mt-0.5">{sh.note}</div>}
                        </td>
                        <td className="p-4">{getRoleBadge(sh.role)}</td>
                        <td className="p-4 text-stone-800 font-medium text-xs">{sh.shiftName}</td>
                        <td className="p-4 text-stone-600 text-xs">{sh.station}</td>
                        <td className="p-4">
                          <span className={`inline-block px-2.5 py-1 rounded-md text-xs font-semibold border ${st.cls}`}>
                            {st.label}
                          </span>
                        </td>
                        <td className="p-4 text-right space-x-1.5 whitespace-nowrap">
                          <select
                            value={sh.status}
                            onChange={(e) => updateShiftStatus(sh.id, e.target.value as ShiftStatus)}
                            className="bg-stone-50 border border-stone-300 rounded-lg px-2 py-1 text-xs text-stone-800"
                          >
                            <option value="scheduled">Đã xếp lịch</option>
                            <option value="working">Đang trực</option>
                            <option value="completed">Hoàn thành</option>
                            <option value="off">Nghỉ phép</option>
                          </select>
                          <button
                            onClick={() => deleteShift(sh.id)}
                            className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-red-50 text-stone-600 hover:text-red-700 text-xs font-medium transition"
                          >
                            Xóa
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Shift Modal */}
      {showShiftModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-stone-900 mb-4">Xếp ca trực mới</h2>
            <form onSubmit={handleCreateShift} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Chọn nhân sự</label>
                <select
                  value={shiftUserId}
                  onChange={(e) => setShiftUserId(e.target.value)}
                  required
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900"
                >
                  {users.filter((u) => u.status === 'active').map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.fullName} ({u.role === 'admin' ? 'Quản lý' : u.role === 'staff' ? 'Nhân viên' : 'Đầu bếp'})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Ngày trực</label>
                  <input
                    type="date"
                    value={shiftDate}
                    onChange={(e) => setShiftDate(e.target.value)}
                    required
                    className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Ca làm việc</label>
                  <select
                    value={shiftName}
                    onChange={(e) => setShiftName(e.target.value)}
                    className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900"
                  >
                    <option value="Ca sáng (09:00 - 14:30)">Ca sáng (09:00 - 14:30)</option>
                    <option value="Ca chiều - tối (14:00 - 22:30)">Ca chiều - tối (14:00 - 22:30)</option>
                    <option value="Ca tối (17:00 - 23:00)">Ca tối (17:00 - 23:00)</option>
                    <option value="Ca hành chính (09:00 - 18:00)">Ca hành chính (09:00 - 18:00)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Vị trí / Khu vực phụ trách</label>
                <input
                  type="text"
                  value={shiftStation}
                  onChange={(e) => setShiftStation(e.target.value)}
                  placeholder="Ví dụ: Sảnh Tầng 1, Bếp chính..."
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Ghi chú ca trực</label>
                <input
                  type="text"
                  value={shiftNote}
                  onChange={(e) => setShiftNote(e.target.value)}
                  placeholder="Nhiệm vụ đặc biệt trong ca..."
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowShiftModal(false)}
                  className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 text-sm font-medium"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-600 text-white text-sm font-medium"
                >
                  Lưu ca trực
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add/Edit User Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-md p-6 shadow-2xl">
            <h2 className="text-xl font-bold text-stone-900 mb-4">
              {editingUser ? 'Chỉnh sửa tài khoản' : 'Thêm tài khoản mới'}
            </h2>

            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Tên đăng nhập</label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ví dụ: staff2"
                  required
                  disabled={!!editingUser}
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-blue-600 focus:bg-white disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">
                  {editingUser ? 'Mật khẩu mới (để trống nếu giữ nguyên)' : 'Mật khẩu'}
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu..."
                  required={!editingUser}
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Họ và tên</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nguyễn Văn A..."
                  required
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1">Vai trò hệ thống</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-blue-600 focus:bg-white"
                >
                  <option value="staff">Nhân viên (Phục vụ / Thu ngân)</option>
                  <option value="chef">Đầu bếp</option>
                  <option value="admin">Quản lý (Admin)</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Số điện thoại</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="090..."
                    className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="email@..."
                    className="w-full bg-stone-50 border border-stone-300 rounded-xl px-3 py-2 text-sm text-stone-900 focus:outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 text-sm font-medium transition"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition shadow-sm"
                >
                  {editingUser ? 'Lưu thay đổi' : 'Tạo tài khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {detailUser && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
            <h2 className="text-xl font-bold text-stone-900">Chi tiết tài khoản</h2>
            <div className="space-y-2.5 text-sm bg-stone-50 p-4 rounded-xl border border-stone-200">
              <div className="flex justify-between">
                <span className="text-stone-500">Họ và tên:</span>
                <span className="text-stone-900 font-semibold">{detailUser.fullName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Tên đăng nhập:</span>
                <span className="text-stone-900 font-mono">{detailUser.username}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Vai trò:</span>
                <span>{getRoleBadge(detailUser.role)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Số điện thoại:</span>
                <span className="text-stone-900">{detailUser.phone || 'Chưa cập nhật'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Email:</span>
                <span className="text-stone-900">{detailUser.email || 'Chưa cập nhật'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Trạng thái:</span>
                <span className={detailUser.status === 'active' ? 'text-emerald-700 font-semibold' : 'text-red-700 font-semibold'}>
                  {detailUser.status === 'active' ? 'Đang hoạt động' : 'Đã khóa'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Ngày tạo:</span>
                <span className="text-stone-700">{new Date(detailUser.createdAt).toLocaleDateString('vi-VN')}</span>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                onClick={() => setDetailUser(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-sm font-medium transition"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-stone-200 rounded-2xl w-full max-w-sm p-6 shadow-2xl space-y-4">
            <h2 className="text-lg font-bold text-stone-900">Xác nhận xóa tài khoản</h2>
            <p className="text-sm text-stone-600">
              Bạn có chắc chắn muốn xóa tài khoản <span className="font-bold text-stone-900">&ldquo;{deleteTarget.fullName}&rdquo;</span> ({deleteTarget.username})? Dữ liệu lịch sử order và hóa đơn liên quan sẽ vẫn được bảo toàn.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 hover:bg-stone-200 text-sm font-medium transition"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl bg-red-700 hover:bg-red-600 text-white text-sm font-medium transition"
              >
                Xác nhận
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
