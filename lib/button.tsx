import type { ComponentProps } from "react";
import { Slot } from "radix-ui";
import { cn } from "./utils";

// shadcn-style composable action, themed with the shared PinPitch tokens.
export function Button({
  asChild = false,
  variant = "primary",
  className,
  ...props
}: ComponentProps<"button"> & {
  asChild?: boolean;
  variant?: "primary" | "dark" | "outline";
}) {
  const Component = asChild ? Slot.Root : "button";
  return (
    <Component
      data-slot="button"
      className={cn(
        "btn disabled:pointer-events-none disabled:opacity-60",
        variant !== "primary" && variant,
        className,
      )}
      {...props}
    />
  );
}
