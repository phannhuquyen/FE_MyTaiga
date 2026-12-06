import { Children, isValidElement, useEffect, useMemo, useRef, useState } from 'react'
import type { ButtonHTMLAttributes, ChangeEvent, ReactNode, SelectHTMLAttributes } from 'react'
import { Icon } from './Icon'

type OptionElementProps = {
  value?: string | number
  disabled?: boolean
  children?: ReactNode
}

type DropdownOption = {
  value: string
  label: ReactNode
  disabled: boolean
}

export interface DropdownSelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, keyof ButtonHTMLAttributes<HTMLButtonElement> | 'value' | 'defaultValue' | 'multiple' | 'size'> {
  children?: ReactNode
  className?: string
  disabled?: boolean
  id?: string
  name?: string
  required?: boolean
  title?: string
  'aria-label'?: string
  'aria-labelledby'?: string
  value?: string | number
  defaultValue?: string | number
  onChange?: (event: ChangeEvent<HTMLSelectElement>) => void
}

function collectOptions(children: ReactNode): DropdownOption[] {
  return Children.toArray(children).flatMap(child => {
    if (!isValidElement<OptionElementProps>(child)) return []
    if (child.type === 'option') {
      return [{ value: String(child.props.value ?? child.props.children ?? ''), label: child.props.children, disabled: Boolean(child.props.disabled) }]
    }
    if (child.type === 'optgroup') return collectOptions(child.props.children)
    return []
  })
}

export function DropdownSelect({
  value,
  defaultValue,
  onChange,
  children,
  className = '',
  disabled = false,
  required,
  id,
  name,
  title,
  'aria-label': ariaLabel,
  'aria-labelledby': ariaLabelledBy,
  ...rest
}: DropdownSelectProps) {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue === undefined ? '' : String(defaultValue))
  const [isOpen, setIsOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const options = useMemo(() => collectOptions(children), [children])
  const currentValue = value === undefined ? uncontrolledValue : String(value)
  const selectedOption = options.find(option => option.value === currentValue) ?? options.find(option => option.value !== '') ?? options[0]
  const rootClassName = `relative ${className.split(/\s+/).includes('w-full') ? 'w-full' : 'inline-block'} min-w-0 align-middle`

  useEffect(() => {
    if (!isOpen) return
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [isOpen])

  const chooseOption = (option: DropdownOption) => {
    if (option.disabled || disabled) return
    if (value === undefined) setUncontrolledValue(option.value)
    const target = document.createElement('select')
    Object.defineProperty(target, 'value', { configurable: true, value: option.value })
    onChange?.({ target, currentTarget: target } as ChangeEvent<HTMLSelectElement>)
    setIsOpen(false)
    triggerRef.current?.focus()
  }

  return (
    <div ref={rootRef} className={rootClassName}>
      {name && <input type="hidden" name={name} value={currentValue} />}
      <button
        {...rest}
        ref={triggerRef}
        id={id}
        type="button"
        title={title}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-required={required || undefined}
        onClick={() => setIsOpen(open => !open)}
        onKeyDown={event => {
          if ((event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') && !isOpen) {
            event.preventDefault()
            setIsOpen(true)
          } else if (event.key === 'Escape' && isOpen) {
            event.preventDefault()
            setIsOpen(false)
          }
        }}
        className={`inline-flex items-center justify-between gap-2 text-left ${className} ${disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
      >
        <span className="min-w-0 flex-1 truncate">{selectedOption?.label ?? ''}</span>
        <Icon name={isOpen ? 'chevron-up' : 'chevron-down'} size={14} className="shrink-0 text-neutral-500" />
      </button>
      {isOpen && !disabled && (
        <div role="listbox" aria-label={ariaLabel || title} className="absolute right-0 top-full z-[70] mt-1 max-h-64 min-w-full overflow-y-auto rounded-lg border border-neutral-200 bg-whiteboard py-1 shadow-lg dark:border-neutral-700 dark:bg-neutral-900">
          {options.map(option => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={option.value === currentValue}
              disabled={option.disabled}
              onClick={() => chooseOption(option)}
              className={`block w-full whitespace-nowrap px-3 py-2 text-left text-sm transition-colors hover:bg-neutral-50 dark:hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50 ${option.value === currentValue ? 'bg-primary-50 font-semibold text-primary-800 dark:bg-neutral-800 dark:text-primary-300' : 'text-neutral-700 dark:text-neutral-200'}`}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
