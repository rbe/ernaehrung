import { Btn, EmptyState, ErrorState, Modal, type BtnVariant } from '@rbe/orgme-ui'
import { useId, type ReactNode, type Ref } from 'react'
import { useTexts } from '../language'
import { COMMON } from './common.texts'
import { problemText } from './problemText'
import type { Loaded } from './useLoad'
import type { Save } from './useSave'

/** The content of a loaded page, with the load error above it and „Erneut laden". */
export function LoadView<T>({ load, children }: { load: Loaded<T>; children: (data: T) => ReactNode }) {
  const texts = useTexts(COMMON)
  return (
    <>
      {load.error !== undefined && (
        <ErrorState onRetry={() => void load.reload()} retryLabel={texts.reload}>
          {problemText(load.error, texts)}
        </ErrorState>
      )}
      {load.data !== undefined && children(load.data)}
      {load.data === undefined && load.error === undefined && <p className="ui-empty">{texts.loading}</p>}
    </>
  )
}

type ActionBtnProps = {
  children: ReactNode
  onClick?: () => void
  variant?: BtnVariant
  type?: 'button' | 'submit'
  /** A write or a question runs. */
  busy?: boolean
  /** There is nothing to do yet. */
  idle?: boolean
  /** For input that is not valid: the real attribute. */
  disabled?: boolean
  'aria-label'?: string
  ref?: Ref<HTMLButtonElement>
}

/**
 * The look of Btn, for a button that must keep the focus: while it is busy or idle it has aria-disabled and
 * ignores a press. The real disabled attribute would drop the focus to the page.
 */
export function ActionBtn({ variant = 'primary', type = 'button', busy, idle, onClick, ...rest }: ActionBtnProps) {
  const inactive = busy || idle
  return (
    <button
      {...rest}
      type={type}
      className={`ui-btn ui-btn--${variant}`}
      aria-disabled={inactive || undefined}
      aria-busy={busy || undefined}
      onClick={(event) => {
        // Also stops the submit of a form, as Enter in a field presses this button.
        if (inactive) event.preventDefault()
        else onClick?.()
      }}
    />
  )
}

export function NoDay({ text }: { text: string }) {
  const texts = useTexts(COMMON)
  return (
    <>
      <EmptyState>{text}</EmptyState>
      <a href="woche">{texts.toWeek}</a>
    </>
  )
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href}>
      <span aria-hidden="true">‹ </span>
      {children}
    </a>
  )
}

export function SaveProblem({ save }: { save: Save }) {
  const texts = useTexts(COMMON)
  if (save.error === undefined) return null
  return (
    <p className="ernaehrung-planer-problem" role="alert">
      {problemText(save.error, texts)}
    </p>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="ernaehrung-planer-field">
      <span>{label}</span>
      {children}
    </label>
  )
}

type FormDialogProps = {
  title: string
  subtitle?: string
  save: Save
  submitDisabled?: boolean
  onClose: () => void
  onSubmit: () => void
  /** A further action beside „Abbrechen". */
  extra?: ReactNode
  children: ReactNode
}

export function FormDialog(props: FormDialogProps) {
  const texts = useTexts(COMMON)
  const titleId = useId()
  return (
    <Modal
      as="form"
      labelledBy={titleId}
      onClose={props.onClose}
      onSubmit={(event) => {
        event.preventDefault()
        props.onSubmit()
      }}
    >
      <h2 id={titleId}>{props.title}</h2>
      {props.subtitle && <p className="ui-sub">{props.subtitle}</p>}
      <div className="ernaehrung-planer-stack">{props.children}</div>
      <SaveProblem save={props.save} />
      <div className="ui-modal-actions">
        {props.extra}
        <Btn variant="secondary" onClick={props.onClose}>
          {texts.cancel}
        </Btn>
        <ActionBtn type="submit" busy={props.save.pending} disabled={props.submitDisabled}>
          {props.save.pending ? texts.saving : texts.save}
        </ActionBtn>
      </div>
    </Modal>
  )
}
