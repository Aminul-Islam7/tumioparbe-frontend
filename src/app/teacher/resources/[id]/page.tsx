'use client';

import { useParams } from 'next/navigation';
import { ResourceDetailView } from '@/components/shared/resource-detail-view';

export default function TeacherResourceDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <ResourceDetailView resourceId={id} backHref="/teacher/resources" />;
}
