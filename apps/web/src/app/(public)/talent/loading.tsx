import { Container } from '@/components/ui/section';

/** M1 while the talent list loads. */
export default function Loading() {
  return (
    <div aria-busy className="animate-pulse motion-reduce:animate-none">
      <div className="h-56 border-b border-outline bg-surface-alt" />
      <Container className="grid gap-xl py-2xl lg:grid-cols-[17.5rem_1fr] lg:py-3xl">
        <div className="hidden h-96 rounded-lg bg-surface-alt lg:block" />
        <div className="grid gap-lg sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="h-80 rounded-lg bg-surface-alt" />
          ))}
        </div>
      </Container>
    </div>
  );
}
