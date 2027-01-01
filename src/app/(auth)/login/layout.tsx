import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'Sign In',
  description: 'Sign in to your Tumio Parbe account.',
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
