import { Btn } from '@rbe/orgme-ui'
import { useTexts } from './language'
import { COMMON } from './planer/common.texts'
import { problemText } from './planer/problemText'
import { SAVE_TEXTS } from './save.texts'
import type { Autosave } from './useAutosave'

/** Says whether the form is stored, and offers another try after a failed write. */
export function SaveState({ save, invalid }: { save: Autosave; invalid?: string }) {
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
          </span>
          <Btn variant="secondary" size="sm" onClick={() => void save.flush()}>
            {texts.retry}
          </Btn>
        </>
      )}
    </div>
  )
}

/** Leaves the form when everything is stored. After a failed write the person can also leave without it. */
export function DoneButtons({ save, onDone, submit }: { save: Autosave; onDone: () => void; submit?: boolean }) {
  const texts = useTexts(SAVE_TEXTS)
  return (
    <>
      {save.phase === 'failed' && (
        <Btn variant="secondary" onClick={onDone}>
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
