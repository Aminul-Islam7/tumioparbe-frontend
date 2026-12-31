import { redirect } from 'next/navigation';

export default async function TeacherResourceDetailRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/resources/${id}`);
}
