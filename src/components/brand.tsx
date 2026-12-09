import Image from "next/image";

/**
 * The Flumii wordmark: the mascot's face, saying "Hi!", beside the name. The name is drawn in the
 * accent, so each theme gets its own file: deep amber on light grounds,
 * bright amber on dark ones. Smaller on phones.
 */
export function Brand() {
  return (
    <span className="flex items-center">
      <Image
        src="/logo-flumii.svg"
        alt="Flumii"
        width={144}
        height={46}
        className="h-auto w-28 md:w-36 dark:hidden"
        loading="eager"
      />
      <Image
        src="/logo-flumii-dark.svg"
        alt="Flumii"
        width={144}
        height={46}
        className="hidden h-auto w-28 md:w-36 dark:block"
        loading="eager"
      />
    </span>
  );
}
