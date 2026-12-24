import { cn } from "@/lib/utils";

/** Assinatura da marca: as três faixas da logo (vermelho, dourado, azul) em linha. */
export function AraraStripe({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("flex h-[3px] w-full", className)}>
      <span className="flex-1 bg-arara-vermelho" />
      <span className="flex-1 bg-arara-dourado" />
      <span className="flex-1 bg-arara-azul" />
    </div>
  );
}
