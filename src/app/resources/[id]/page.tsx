import React from 'react';
import { ResourceDetailView } from '@/components/shared/resource-detail-view';

export default async function SharedResourceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <ResourceDetailView resourceId={id} />
    </div>
  );
}
