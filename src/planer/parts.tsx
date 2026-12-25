import { Btn, ErrorState, Modal } from '@rbe/orgme-ui'
import { useId, type ReactNode } from 'react'
import { problemText } from './problemText'
import type { Loaded } from './useLoad'
import type { Save } from './useSave'

/** The content of a loaded page, with the load error above it and „Erneut laden". */
export function LoadView<T>({ load, children }: { load: Loaded<T>; children: (data: T) => ReactNode }) {
  return (
    <>
      {load.error !== undefined && (
        <ErrorState onRetry={() => void load.reload()} retryLabel="Erneut laden">
          {problemText(load.error)}
        </ErrorState>
      )}
      {load.data !== undefined && children(load.data)}
      {load.data === undefined && load.error === undefined && <p className="ui-empty">Lädt …</p>}
    </>
  )
}

export function SaveProblem({ save }: { save: Save }) {
  if (!save.error) return null
  return (
    <p className="ernaehrung-planer-problem" role="alert">
      {save.error}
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
          Abbrechen
        </Btn>
        <Btn type="submit" disabled={props.save.pending || props.submitDisabled}>
          {props.save.pending ? 'Speichern …' : 'Speichern'}
        </Btn>
      </div>
    </Modal>
  )
}
