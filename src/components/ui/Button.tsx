import { forwardRef, type ButtonHTMLAttributes, type PropsWithChildren } from "react";
import { cn } from "@/utils/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

const variantClasses: Record<Variant, string> = {
  primary: "",
  secondary: "is-secondary",
  ghost: "is-ghost",
  danger: "is-danger",
};

const sizeClasses: Record<Size, string> = {
  sm: "button-sm",
  md: "",
  lg: "button-lg",
};

export const Button = forwardRef<HTMLButtonElement, PropsWithChildren<ButtonProps>>(
  function Button({ children, className, variant = "primary", size = "md", loading, disabled, ...props }, ref) {
    return (
      <button
        ref={ref}
        className={cn(
          "button",
          variantClasses[variant],
          sizeClasses[size],
          loading && "is-loading",
          className,
        )}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        {...props}
      >
        {loading && <span className="spinner" aria-hidden="true" />}
        {children}
      </button>
    );
  },
);
