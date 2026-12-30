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

const optionalEmailSchema = z
  .string()
  .trim()
  .email('Enter a valid email address.')
  .optional()
  .or(z.literal(''));

const ALLOWED_FB_HOSTS = new Set([
  'facebook.com',
  'www.facebook.com',
  'm.facebook.com',
  'mbasic.facebook.com',
  'web.facebook.com',
  'fb.com',
  'www.fb.com',
]);

export const optionalFacebookUrlSchema = z
  .string()
  .trim()
  .max(250, 'Facebook URL is too long.')
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val.startsWith('http') ? val : `https://${val}`);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
        const host = parsed.hostname.toLowerCase();
        return ALLOWED_FB_HOSTS.has(host) && parsed.pathname.length > 1;
      } catch {
        return false;
      }
    },
    {
      message:
        'Enter a valid facebook.com profile URL (e.g. https://facebook.com/your.username).',
    }
  )
  .transform((val) => {
    if (!val) return '';
    return val.startsWith('http://') || val.startsWith('https://') ? val : `https://${val}`;
  })
  .optional()
  .or(z.literal(''));

export const districtSchema = z
  .string()
  .trim()
  .min(2, 'Please select your district.')
  .max(100);

export const loginSchema = z.object({
  phone: bdPhoneSchema,
  password: z.string().min(4, 'Password is required.'),
  forceLogoutOthers: z.boolean().optional(),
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

export const registerSchema = z.object({
  phone: bdPhoneSchema,
  otpCode: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit OTP code.'),
  name: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(100),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(72),
  accountType: z.enum(['parent', 'self']),
  district: districtSchema,
  contactEmail: optionalEmailSchema,
  facebookProfile: optionalFacebookUrlSchema,
  studentName: z.string().trim().max(100).optional().or(z.literal('')),
  studentGrade: z.string().trim().max(50).optional().or(z.literal('')),
  preferredLang: z.enum(['bn', 'en']).optional(),
});

export const forgotPasswordResetSchema = z.object({
  phone: bdPhoneSchema,
  otpCode: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit OTP code.'),
  newPassword: z.string().min(6, 'Password must be at least 6 characters.').max(72),
});

export const resetByTokenSchema = z.object({
  token: z.string().min(16, 'Invalid reset link.'),
  newPassword: z.string().min(6, 'Password must be at least 6 characters.').max(72),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(4, 'Current password is required.'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters.').max(72),
});

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100),
  district: districtSchema,
  contactEmail: optionalEmailSchema,
  facebookProfile: optionalFacebookUrlSchema,
  preferredLang: z.enum(['bn', 'en']).optional(),
});

export const adminCreateUserSchema = z.object({
  name: z.string().trim().min(2, 'Full name is required.').max(100),
  phone: bdPhoneSchema,
  district: districtSchema,
  contactEmail: optionalEmailSchema,
  facebookProfile: optionalFacebookUrlSchema,
  role: z.enum(['user', 'teacher', 'admin']),
  accountType: z.enum(['parent', 'self']),
  maxDevices: z.number().int().min(1).max(20).nullable().optional(),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(72),
  adminPassword: z.string().min(4, 'Your admin password is required to authorize this action.'),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ForgotPasswordResetInput = z.infer<typeof forgotPasswordResetSchema>;
export type ResetByTokenInput = z.infer<typeof resetByTokenSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type AdminCreateUserInput = z.infer<typeof adminCreateUserSchema>;
