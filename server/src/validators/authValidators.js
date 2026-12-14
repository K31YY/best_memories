import { z } from 'zod';
import { trimmedRequired } from './common.js';

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Email is required.' })
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address.'),
  password: z
    .string({ required_error: 'Password is required.' })
    .min(1, 'Password is required.')
    .max(200, 'Password is too long.'),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string({ required_error: 'Current password is required.' }).min(1, 'Current password is required.'),
    newPassword: z
      .string({ required_error: 'New password is required.' })
      .min(8, 'Your new password needs at least 8 characters.')
      .max(200, 'That password is too long.'),
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'Your new password must be different from the current one.',
    path: ['newPassword'],
  });

export const updateAccountSchema = z.object({
  name: trimmedRequired(80, 'Name'),
  email: z.string().trim().toLowerCase().email('Please enter a valid email address.'),
});
