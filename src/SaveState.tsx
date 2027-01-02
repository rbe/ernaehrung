import { Btn } from '@rbe/orgme-ui'
import { useTexts } from './language'
import { SignInLink } from './Login'
import { COMMON } from './planer/common.texts'
import { problemText } from './planer/problemText'
import { SAVE_TEXTS } from './save.texts'
import type { Autosave } from './useAutosave'

type SaveStateProps = {
  save: Autosave
  /** Why the form is not valid. */
  invalid?: string
  /** Shows what is stored again. For a form that does not close. */
  onUndo?: () => void
}

/** Says whether the form is stored, and offers another try after a failed write. */
export function SaveState({ save, invalid, onUndo }: SaveStateProps) {
  const texts = useTexts(SAVE_TEXTS)
  const common = useTexts(COMMON)
  const states = { idle: '', failed: '', saving: texts.saving, saved: texts.saved, invalid: invalid ?? texts.invalid }
  return (
    <div className="foodie-save">
      <span role="status" className="ui-sub">
        {states[save.phase]}
      </span>
      {save.phase === 'failed' && (
        <>
          <span role="alert" className="foodie-save-problem">
            {problemText(save.error, common)}
            <SignInLink problem={save.error} />
          </span>
          <Btn variant="secondary" size="sm" onClick={() => void save.flush()}>
            {texts.retry}
          </Btn>
          {onUndo && (
            <Btn variant="secondary" size="sm" onClick={onUndo}>
              {texts.undo}
            </Btn>
          )}
        </>
      )}
    </div>
  )
}

/** Leaves the form when everything is stored. When something cannot be stored, the person can leave without it. */
export function DoneButtons({ save, onDone, submit }: { save: Autosave; onDone: () => void; submit?: boolean }) {
  const texts = useTexts(SAVE_TEXTS)
  function leaveWithout() {
    save.discard()
    onDone()
  }
  return (
    <>
      {save.stuck && (
        <Btn variant="secondary" onClick={leaveWithout}>
          {texts.discard}
        </Btn>
      )}
      <Btn type={submit ? 'submit' : 'button'} onClick={submit ? undefined : () => void leaveWhenStored(save, onDone)}>
        {texts.done}
      </Btn>
    </>
  )
}

export async function leaveWhenStored(save: Autosave, onDone: () => void) {
  if (await save.flush()) onDone()
}
