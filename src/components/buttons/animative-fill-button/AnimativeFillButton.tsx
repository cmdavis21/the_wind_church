'use client';
import cn from 'classnames';
import React, { forwardRef } from 'react';

type ButtonSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
type ButtonVariant = 'primary' | 'navy' | 'brand' | 'outline' | 'ghost';

interface AnimativeFillButtonProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'className'
> {
  size?: ButtonSize;
  variant?: ButtonVariant;
  className?: string;
  children: React.ReactNode;
}

const sizeStyles: Record<ButtonSize, string> = {
  xs: 'px-2 py-1 text-xs',
  sm: 'px-3 py-1.5 text-sm',
  md: 'px-4 py-2 text-base',
  lg: 'px-lg py-2.5 text-base',
  xl: 'px-6 py-3 text-lg',
};

const variantStyles: Record<
  ButtonVariant,
  {
    base: string;
    fill: string;
    text: string;
  }
> = {
  primary: {
    base: 'border border-brand-primary bg-brand-primary shadow-sm',
    fill: 'bg-brand-dark',
    text: 'text-black',
  },
  navy: {
    base: 'border border-light-navy bg-light-navy dark:border-dark-navy dark:bg-dark-navy',
    fill: 'bg-brand-primary',
    text: 'text-white group-hover:text-black transition-colors duration-300',
  },
  brand: {
    base: 'border border-brand-primary bg-transparent',
    fill: 'bg-brand-primary',
    text: 'text-brand-primary group-hover:text-black transition-colors duration-300',
  },
  outline: {
    base: 'border border-light-gray bg-transparent dark:border-dark-gray',
    fill: 'bg-light-gray dark:bg-dark-gray',
    text: 'text-dark-primaryText group-hover:text-light-primaryText dark:text-dark-primaryText group-hover:dark:text-dark-primaryText',
  },
  ghost: {
    base: 'border border-transparent bg-transparent',
    fill: 'bg-light-gray dark:bg-dark-gray',
    text: 'text-light-navy dark:text-brand-primary',
  },
};

const AnimativeFillButton = forwardRef<HTMLButtonElement, AnimativeFillButtonProps>(
  (
    {
      size = 'md',
      variant = 'primary',
      onClick,
      className,
      children,
      disabled,
      type = 'button',
      ...rest
    },
    ref
  ) => {
    const styles = variantStyles[variant];

    return (
      <button
        ref={ref}
        type={type}
        onClick={onClick}
        disabled={disabled}
        aria-disabled={disabled}
        className={cn(
          'relative group w-fit rounded-full shadow',
          styles.base,
          disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer',
          'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-primary',
          className
        )}
        {...rest}
      >
        <div className="absolute inset-0 overflow-hidden rounded-full">
          <div
            aria-hidden="true"
            className={cn(
              'absolute right-0 origin-right h-full rounded-full w-0',
              styles.fill,
              !disabled && 'transition-[width] duration-500 ease-out group-hover:w-full'
            )}
          />
        </div>

        <div
          className={cn(
            'relative flex items-center justify-center gap-2 font-semibold tracking-wide',
            sizeStyles[size],
            styles.text
          )}
        >
          {children}
        </div>
      </button>
    );
  }
);

AnimativeFillButton.displayName = 'AnimativeFillButton';

export default AnimativeFillButton;
