import { Container, PageTitle } from './ui';
export function Doc({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return <Container className="max-w-3xl"><PageTitle title={title} sub={sub} /><div className="space-y-4 leading-relaxed [&_h2]:mt-6 [&_h2]:text-xl [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc [&_a]:font-semibold [&_a]:text-link [&_a]:underline">{children}</div></Container>;
}
