import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full text-sm font-semibold transition-all duration-200 disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98] [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-forest text-white hover:bg-forest-700 shadow-soft',
        secondary: 'bg-sand text-forest hover:bg-sand-200',
        outline: 'border border-forest/30 text-forest hover:bg-forest hover:text-white',
        ghost: 'text-forest hover:bg-forest/10',
        light: 'bg-white text-forest hover:bg-sand-200',
        destructive: 'bg-red-700 text-white hover:bg-red-800',
        link: 'text-leaf underline-offset-4 hover:underline rounded-none px-0',
      },
      size: { default: 'h-11 px-6', sm: 'h-9 px-4 text-[13px]', lg: 'h-13 px-8 text-base', icon: 'size-10' },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean
}
export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild, ...props }, ref) => {
  const Comp = asChild ? Slot : 'button'
  return <Comp ref={ref} className={cn(buttonVariants({ variant, size }), className)} {...props} />
})
Button.displayName = 'Button'
