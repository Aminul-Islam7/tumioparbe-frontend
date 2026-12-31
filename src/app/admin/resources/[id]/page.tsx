import { redirect } from 'next/navigation';

export default async function AdminResourceDetailRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/resources/${id}`);
}
