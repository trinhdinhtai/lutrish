import Image from "next/image";

export function Brand() {
  return (
    <span className="flex items-center gap-2 text-lg font-semibold tracking-tight">
      <Image src="/logo.svg" alt="" width={32} height={32} />
      Lutrish
    </span>
  );
}
