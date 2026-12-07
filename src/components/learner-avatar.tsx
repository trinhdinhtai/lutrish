import { UserRound } from "lucide-react";
import { NAMELESS_LEARNER } from "@/core/learner-name";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

/**
 * One letter for an avatar: a Vietnamese name ends with the given name,
 * so "Trịnh Đình Tài" is T. Null for a Learner without a name, whose
 * avatar is the same everywhere rather than a letter of their email or
 * of NAMELESS_LEARNER.
 */
export function initialOf(name: string) {
  const trimmed = name.trim();
  if (!trimmed || trimmed === NAMELESS_LEARNER) return null;
  const words = trimmed.split(/\s+/);
  return words[words.length - 1][0].toLocaleUpperCase("vi");
}

/**
 * A Learner's picture, or while there is none the initial of their name,
 * or a person icon when they have no name. `name` is their name as stored
 * or as learnerDisplayName gives it.
 */
export function LearnerAvatar({
  name,
  image,
  className,
  fallbackClassName,
}: {
  name: string;
  image?: string | null;
  className?: string;
  fallbackClassName?: string;
}) {
  const initial = initialOf(name);
  return (
    <Avatar className={className}>
      {image && <AvatarImage src={image} alt="" />}
      <AvatarFallback
        className={cn(
          "bg-secondary font-medium text-secondary-foreground",
          fallbackClassName,
        )}
      >
        {initial ?? <UserRound aria-hidden className="size-[55%]" />}
      </AvatarFallback>
    </Avatar>
  );
}
