import { Container } from '@/components/ui/section';

/** M3 while the job list loads. */
export default function Loading() {
  return (
    <div aria-busy className="animate-pulse motion-reduce:animate-none">
      <div className="h-56 border-b border-outline bg-surface-alt" />
      <Container className="grid gap-xl py-2xl lg:grid-cols-[17.5rem_1fr] lg:py-3xl">
        <div className="hidden h-96 rounded-lg bg-surface-alt lg:block" />
        <div className="flex flex-col gap-lg">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="h-56 rounded-lg bg-surface-alt" />
          ))}
        </div>
      </Container>
    </div>
  );
}
