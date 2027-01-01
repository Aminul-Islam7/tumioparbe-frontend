import React from 'react';
import type { Metadata } from 'next';
import { eq } from 'drizzle-orm';
import { db } from '@/db';
import { resources } from '@/db/schema';
import { ResourceDetailView } from '@/components/shared/resource-detail-view';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const [row] = await db
      .select({ title: resources.title, description: resources.description })
      .from(resources)
      .where(eq(resources.id, id))
      .limit(1);
    if (!row) return { title: 'Resource' };
    return {
      title: row.title,
      description: row.description || 'Study resource on Tumio Parbe.',
      openGraph: {
        title: `${row.title} | Tumio Parbe`,
        description: row.description || 'Study resource on Tumio Parbe.',
        images: [{ url: '/logo.png', width: 512, height: 512, alt: 'Tumio Parbe' }],
      },
    };
  } catch {
    return { title: 'Resource' };
  }
}

export default async function SharedResourceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ResourceDetailView resourceId={id} />;
}
