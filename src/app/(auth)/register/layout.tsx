import type { Metadata } from 'next';
import React from 'react';

export const metadata: Metadata = {
  title: 'Register',
  description: 'Create your Tumio Parbe parent or learner account.',
};

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return children;
}
