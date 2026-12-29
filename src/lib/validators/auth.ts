import { z } from 'zod';

export const bdPhoneSchema = z
  .string()
  .trim()
  .transform((val) => {
    const digits = val.replace(/\D/g, '');
    if (digits.startsWith('880') && digits.length === 13) return digits.slice(2);
    if (digits.startsWith('1') && digits.length === 10) return `0${digits}`;
    return digits;
  })
  .refine((val) => /^01[3-9]\d{8}$/.test(val), {
    message: 'Enter a valid 11-digit Bangladeshi phone number (01XXXXXXXXX).',
  });

export const loginSchema = z.object({
  phone: bdPhoneSchema,
  password: z.string().min(4, 'Password is required.'),
  forceLogoutOthers: z.boolean().optional().default(false),
});

export const otpRequestSchema = z.object({
  phone: bdPhoneSchema,
  purpose: z.enum(['register', 'password_reset']),
});

export const otpVerifySchema = z.object({
  phone: bdPhoneSchema,
  purpose: z.enum(['register', 'password_reset']),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit OTP code.'),
});

export const registerSchema = z
  .object({
    phone: bdPhoneSchema,
    otpCode: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit OTP code.'),
    name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(100),
    password: z.string().min(6, 'Password must be at least 6 characters.').max(72),
    confirmPassword: z.string().min(6, 'Please confirm your password.'),
    accountType: z.enum(['parent', 'self']).default('parent'),
    contactEmail: z
      .string()
      .trim()
      .email('Enter a valid email address.')
      .optional()
      .or(z.literal('')),
    address: z.string().trim().max(300).optional().or(z.literal('')),
    facebookProfile: z.string().trim().max(200).optional().or(z.literal('')),
    studentName: z.string().trim().max(100).optional().or(z.literal('')),
    studentAge: z.coerce.number().int().min(3).max(99).optional().or(z.literal('')),
    studentGrade: z.string().trim().max(50).optional().or(z.literal('')),
    preferredLang: z.enum(['bn', 'en']).optional().default('bn'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export const forgotPasswordResetSchema = z
  .object({
    phone: bdPhoneSchema,
    otpCode: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit OTP code.'),
    newPassword: z.string().min(6, 'Password must be at least 6 characters.').max(72),
    confirmPassword: z.string().min(6, 'Please confirm your password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export const resetByTokenSchema = z
  .object({
    token: z.string().min(16, 'Invalid reset link.'),
    newPassword: z.string().min(6, 'Password must be at least 6 characters.').max(72),
    confirmPassword: z.string().min(6, 'Please confirm your password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(4, 'Current password is required.'),
    newPassword: z.string().min(6, 'New password must be at least 6 characters.').max(72),
    confirmPassword: z.string().min(6, 'Please confirm your new password.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match.',
  });

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  contactEmail: z.string().trim().email('Enter a valid email address.').optional().or(z.literal('')),
  address: z.string().trim().max(300).optional().or(z.literal('')),
  facebookProfile: z.string().trim().max(200).optional().or(z.literal('')),
  preferredLang: z.enum(['bn', 'en']).optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ForgotPasswordResetInput = z.infer<typeof forgotPasswordResetSchema>;
export type ResetByTokenInput = z.infer<typeof resetByTokenSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
