import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export interface AuthCardProps {
  children: ReactNode
  className?: string
}

export function AuthCard({ children, className }: AuthCardProps) {
  return (
    <div
      className={cn(
        'relative overflow-hidden',
        className,
      )}
    >
      {children}
    </div>
  )
}
