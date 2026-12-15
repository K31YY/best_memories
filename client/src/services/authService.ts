import api from './api';
import type { CoupleSettings, SessionPayload, User } from '../types';

interface Envelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

export const authService = {
  async session(): Promise<SessionPayload> {
    const { data } = await api.get<Envelope<SessionPayload>>('/auth/session');
    return data.data;
  },

  async login(email: string, password: string): Promise<{ user: User; settings?: CoupleSettings }> {
    const { data } = await api.post<Envelope<{ user: User; settings?: CoupleSettings }>>('/auth/login', { email, password });
    return data.data;
  },

  async logout(): Promise<void> {
    await api.post('/auth/logout');
  },

  async me(): Promise<{ user: User; settings: CoupleSettings }> {
    const { data } = await api.get<Envelope<{ user: User; settings: CoupleSettings }>>('/auth/me');
    return data.data;
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<string> {
    const { data } = await api.patch<Envelope<null>>('/auth/password', { currentPassword, newPassword });
    return data.message || 'Password updated.';
  },

  async updateAccount(name: string, email: string): Promise<User> {
    const { data } = await api.patch<Envelope<{ user: User }>>('/auth/account', { name, email });
    return data.data.user;
  },
};

export default authService;
