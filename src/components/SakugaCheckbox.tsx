import { useEffect, useRef, type ReactNode } from 'react'

export interface SakugaCheckboxElement extends HTMLElement {
  checked: boolean
  disabled: boolean
  name: string
  value: string
}

declare module 'react' {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      'sakuga-checkbox': React.DetailedHTMLProps<
        React.HTMLAttributes<SakugaCheckboxElement>,
        SakugaCheckboxElement
      > & {
        name?: string
        value?: string
        checked?: boolean
        disabled?: boolean
      }
    }
  }
}

interface SakugaCheckboxProps {
  name?: string
  value?: string
  checked: boolean
  disabled?: boolean
  className?: string
  onChange: (checked: boolean) => void
  children: ReactNode
}

export function SakugaCheckbox({
  name,
  value,
  checked,
  disabled = false,
  className,
  onChange,
  children,
}: SakugaCheckboxProps) {
  const ref = useRef<SakugaCheckboxElement>(null)
  const onChangeRef = useRef(onChange)

  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const handleChange = () => {
      onChangeRef.current(Boolean(el.checked))
    }

    el.addEventListener('change', handleChange)
    return () => el.removeEventListener('change', handleChange)
  }, [])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (value !== undefined) {
      el.setAttribute('value', value)
    } else {
      el.removeAttribute('value')
    }
  }, [value])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (el.checked !== checked) {
      el.checked = checked
    }
  }, [checked])

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.disabled = disabled
  }, [disabled])

  return (
    <sakuga-checkbox
      ref={ref}
      name={name}
      checked={checked || undefined}
      disabled={disabled || undefined}
      className={className}
    >
      {children}
    </sakuga-checkbox>
  )
}
