import type { ButtonHTMLAttributes } from 'react'
import { cx } from './utils'

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline'
export type ButtonSize = 'sm' | 'md'

const baseClass =
  'inline-flex items-center justify-center gap-2 rounded-[var(--ref-radius-md)] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand)] disabled:cursor-not-allowed disabled:opacity-60'

const variantClass: Record<ButtonVariant, string> = {
  primary: 'bg-[var(--color-brand)] text-white hover:opacity-90',
  secondary:
    'border border-[var(--color-border)] bg-[var(--color-surface-elevated)] text-[var(--color-text-primary)] hover:bg-[var(--color-surface)]',
  ghost: 'bg-transparent text-[var(--color-text-primary)] hover:bg-[var(--color-surface)]',
  danger: 'bg-[var(--color-error)] text-white hover:opacity-90',
  outline:
    'border border-[var(--color-brand)] bg-transparent text-[var(--color-brand)] hover:bg-[var(--color-surface)]',
}

const sizeClass: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-9 px-4 text-sm',
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
}

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}: ButtonProps) {
  return (
    <button className={cx(baseClass, variantClass[variant], sizeClass[size], className)} {...props}>
      {children}
    </button>
  )
}
