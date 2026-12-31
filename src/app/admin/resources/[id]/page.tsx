'use client';

import { useParams } from 'next/navigation';
import { ResourceDetailView } from '@/components/shared/resource-detail-view';

export default function AdminResourceDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <ResourceDetailView resourceId={id} backHref="/admin/resources" />;
}
