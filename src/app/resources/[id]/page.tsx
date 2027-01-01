import React from 'react';
import { ResourceDetailView } from '@/components/shared/resource-detail-view';

export default async function SharedResourceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ResourceDetailView resourceId={id} />;
}
