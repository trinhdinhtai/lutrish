import Image from "next/image";

/**
 * The Flumii wordmark: the mascot beside the name. The name is drawn in the
 * accent, so each theme gets its own file: deep amber on light grounds,
 * bright amber on dark ones.
 */
export function Brand() {
  return (
    <span className="flex items-center">
      <Image
        src="/logo-flumii.svg"
        alt="Flumii"
        width={128}
        height={46}
        className="dark:hidden"
        loading="eager"
      />
      <Image
        src="/logo-flumii-dark.svg"
        alt="Flumii"
        width={128}
        height={46}
        className="hidden dark:block"
        loading="eager"
      />
    </span>
  );
}
