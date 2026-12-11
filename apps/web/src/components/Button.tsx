import type { ButtonHTMLAttributes } from 'react';

const variants = {
  primary: 'bg-accent text-white hover:bg-accent-strong active:translate-y-px',
  secondary: 'border border-line bg-card text-ink hover:border-accent hover:text-accent',
  danger: 'bg-danger text-white hover:bg-[#862b1f] active:translate-y-px',
  ghost: 'text-accent hover:bg-accent-soft',
} as const;

export function Button({
  variant = 'primary',
  className = '',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants }) {
  return (
    <button
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition-[background-color,border-color,color,transform] duration-150 disabled:cursor-not-allowed disabled:opacity-45 ${variants[variant]} ${className}`}
      {...props}
    />
  );
}
