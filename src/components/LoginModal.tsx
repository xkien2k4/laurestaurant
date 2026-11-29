import React, { useState } from 'react';
import { useRestaurant } from '../context/RestaurantContext';

export const LoginModal: React.FC = () => {
  const { login } = useRestaurant();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = login(username, password);
    if (!res.success) {
      setError(res.message);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 via-[#faf8f5] to-red-50 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(185,28,28,0.08)_0,transparent_65%)] pointer-events-none"></div>

      <div className="bg-white/95 backdrop-blur-xl border border-stone-200 rounded-2xl shadow-xl shadow-stone-300/40 w-full max-w-md p-8 relative z-10 text-stone-900">
        <div className="text-center mb-6">
          <img
            src="/assets/images/logo.png"
            alt="LauRestaurant Logo"
            className="w-36 h-auto mx-auto mb-3 object-contain drop-shadow-sm"
          />
          <div className="inline-block px-3 py-1 rounded-full bg-red-50 text-red-700 text-xs font-semibold uppercase tracking-widest border border-red-200 mb-2">
            Hệ thống quản lý nhà hàng lẩu
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">LauRestaurant</h1>
          <p className="text-stone-500 text-sm mt-1">Đăng nhập để tiếp tục làm việc</p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleLoginSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-stone-700 mb-1">Tên đăng nhập</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Nhập tên đăng nhập..."
              required
              className="w-full bg-stone-50 border border-stone-300 rounded-lg px-4 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-red-600 focus:bg-white transition"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-stone-700 mb-1">Mật khẩu</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu..."
              required
              className="w-full bg-stone-50 border border-stone-300 rounded-lg px-4 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:border-red-600 focus:bg-white transition"
            />
          </div>
          <button
            type="submit"
            className="w-full bg-gradient-to-r from-red-700 to-amber-600 hover:from-red-600 hover:to-amber-500 text-white font-semibold py-2.5 rounded-lg shadow-md shadow-red-700/20 transition"
          >
            Đăng nhập hệ thống
          </button>
        </form>

        <div className="mt-6 text-center text-xs text-stone-500">
          LauRestaurant Hotpot Management System &copy; 2026
        </div>
      </div>
    </div>
  );
};
