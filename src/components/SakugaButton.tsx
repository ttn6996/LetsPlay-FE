import { forwardRef, useEffect, useImperativeHandle, useRef, type ReactNode } from 'react'

export interface SakugaButtonElement extends HTMLElement {
  disabled: boolean
  done: (hold?: number) => void
}

declare module 'react' {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace JSX {
    interface IntrinsicElements {
      'sakuga-button': React.DetailedHTMLProps<
        React.HTMLAttributes<SakugaButtonElement>,
        SakugaButtonElement
      > & {
        variant?: 'primary' | 'secondary'
        type?: 'button' | 'submit'
        disabled?: boolean
      }
    }
  }
}

interface SakugaButtonProps {
  variant?: 'primary' | 'secondary'
  type?: 'button' | 'submit'
  disabled?: boolean
  className?: string
  onClick?: () => void
  children: ReactNode
}

export const SakugaButton = forwardRef<SakugaButtonElement, SakugaButtonProps>(
  function SakugaButton(
    { variant = 'primary', type = 'button', disabled = false, className, onClick, children },
    forwardedRef
  ) {
    const innerRef = useRef<SakugaButtonElement>(null)
    const onClickRef = useRef(onClick)

    useImperativeHandle(forwardedRef, () => innerRef.current as SakugaButtonElement, [])

    useEffect(() => {
      onClickRef.current = onClick
    }, [onClick])

    useEffect(() => {
      const el = innerRef.current
      if (!el) return

      const handleClick = () => {
        if (el.disabled) return
        onClickRef.current?.()
      }

      el.addEventListener('click', handleClick)
      return () => el.removeEventListener('click', handleClick)
    }, [])

    useEffect(() => {
      const el = innerRef.current
      if (!el) return
      el.disabled = disabled
    }, [disabled])

    return (
      <sakuga-button
        ref={innerRef}
        variant={variant === 'secondary' ? 'secondary' : undefined}
        type={type}
        disabled={disabled || undefined}
        className={className}
      >
        {children}
      </sakuga-button>
    )
  }
)
