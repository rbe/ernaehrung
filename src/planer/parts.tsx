import { Btn, EmptyState, ErrorState, Modal, type BtnVariant } from '@rbe/orgme-ui'
import { useId, type ReactNode, type Ref } from 'react'
import { useTexts } from '../language'
import { SignInLink } from '../Login'
import { DoneButtons, leaveWhenStored, SaveState } from '../SaveState'
import { useAutosave } from '../useAutosave'
import { COMMON } from './common.texts'
import { problemText } from './problemText'
import type { Loaded } from './useLoad'
import { useSave, type Save } from './useSave'

/** The content of a loaded page, with the load error above it and „Erneut laden". */
export function LoadView<T>({ load, children }: { load: Loaded<T>; children: (data: T) => ReactNode }) {
  const texts = useTexts(COMMON)
  return (
    <>
      {load.error !== undefined && (
        <ErrorState onRetry={() => void load.reload()} retryLabel={texts.reload}>
          {problemText(load.error, texts)}
          <SignInLink problem={load.error} />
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

export function SaveProblem({ save, onRetry }: { save: Pick<Save, 'error'>; onRetry?: () => void }) {
  const texts = useTexts(COMMON)
  if (save.error === undefined) return null
  return (
    <div className="foodie-planer-row">
      <p className="foodie-planer-problem" role="alert">
        {problemText(save.error, texts)}
        <SignInLink problem={save.error} />
      </p>
      {onRetry && (
        <Btn variant="secondary" size="sm" onClick={onRetry}>
          {texts.retry}
        </Btn>
      )}
    </div>
  )
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="foodie-planer-field">
      <span>{label}</span>
      {children}
    </label>
  )
}

type FormDialogProps<T> = {
  title: string
  /** What the form stores, or null while it is not valid. */
  value: T | null
  /** Why the form is not valid. */
  invalid?: string
  write: (value: T) => Promise<unknown>
  /** Runs after each write. */
  onSaved: () => Promise<void>
  onClose: () => void
  /** The name of the button that creates a new record. Without it, each change is saved at once. */
  createLabel?: string
  children: ReactNode
}

/** A dialog for one record (docs/adr/ADR-2027-01-01-x5z.md). */
export function FormDialog<T>({ createLabel, ...props }: FormDialogProps<T>) {
  return createLabel ? <NewRecordDialog {...props} createLabel={createLabel} /> : <EditDialog {...props} />
}

type FrameProps = { title: string; onClose: () => void; onSubmit: () => void; actions: ReactNode; children: ReactNode }

function DialogFrame({ title, onClose, onSubmit, actions, children }: FrameProps) {
  const titleId = useId()
  return (
    <Modal
      as="form"
      labelledBy={titleId}
      onClose={onClose}
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      <h2 id={titleId}>{title}</h2>
      {children}
      <div className="ui-modal-actions">{actions}</div>
    </Modal>
  )
}

function EditDialog<T>({ title, value, invalid, write, onSaved, onClose, children }: FormDialogProps<T>) {
  const store = async (changed: T) => {
    await write(changed)
    await onSaved()
  }
  const save = useAutosave(value, store, { leave: write })
  const leave = () => void leaveWhenStored(save, onClose)
  return (
    <DialogFrame
      title={title}
      onClose={leave}
      onSubmit={leave}
      actions={<DoneButtons save={save} onDone={onClose} submit />}
    >
      <div className="foodie-planer-stack" onBlur={save.onBlur}>
        {children}
      </div>
      <SaveState save={save} invalid={invalid} />
    </DialogFrame>
  )
}

type NewRecordProps<T> = FormDialogProps<T> & { createLabel: string }

function NewRecordDialog<T>({ title, value, write, onSaved, onClose, createLabel, children }: NewRecordProps<T>) {
  const texts = useTexts(COMMON)
  const save = useSave()

  async function create() {
    if (value === null) return
    const created = await save.run(async () => {
      await write(value)
      await onSaved()
    })
    if (created) onClose()
  }

  return (
    <DialogFrame
      title={title}
      onClose={onClose}
      onSubmit={() => void create()}
      actions={
        <>
          <Btn variant="secondary" onClick={onClose}>
            {texts.cancel}
          </Btn>
          <ActionBtn type="submit" busy={save.pending} disabled={value === null}>
            {save.pending ? texts.saving : createLabel}
          </ActionBtn>
        </>
      }
    >
      <div className="foodie-planer-stack">{children}</div>
      <SaveProblem save={save} />
    </DialogFrame>
  )
}
