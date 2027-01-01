import { Badge, Btn, Card } from '@rbe/orgme-ui'
import { Fragment, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import type { AiState, FoodCategory, OwnWord, WordOverview } from '../../shared/types'
import { useTexts } from '../language'
import { AiButton } from './AiButton'
import { COMMON } from './common.texts'
import { LABELS } from './labels'
import { usePlanner } from './page'
import { ActionBtn, LoadView, SaveProblem } from './parts'
import { useAiQuestion } from './useAiQuestion'
import { useLoad } from './useLoad'
import { useSave } from './useSave'
import { WordDialog } from './WordDialog'
import { WORD_TEXTS } from './words.texts'

/** The most names that the card shows and that one question asks about. */
const MAX_SHOWN = 40

/** The ingredient names with groups of the person, and the names of the recipes that the word list does not know. */
export function OwnWords() {
  const api = usePlanner()
  const texts = useTexts(WORD_TEXTS)
  const load = useLoad(useCallback(() => api.listWords(), [api]))
  return (
    <Card title={texts.title}>
      <p className="ui-sub">{texts.sub}</p>
      <LoadView load={load}>{(words) => <Words words={words} onChanged={load.reload} />}</LoadView>
    </Card>
  )
}

function Words({ words, onChanged }: { words: WordOverview; onChanged: () => Promise<void> }) {
  const api = usePlanner()
  const texts = useTexts(WORD_TEXTS)
  const common = useTexts(COMMON)
  const write = useSave()
  const content = useRef<HTMLDivElement>(null)
  const [editing, setEditing] = useState<{ word: OwnWord; isNew: boolean } | null>(null)
  const [suggestions, setSuggestions] = useState<OwnWord[]>([])
  const wasEditing = useRef(false)
  // The dialog gives the focus back to the button that opened it, and a saved name has lost that button.
  useEffect(() => {
    if (wasEditing.current && !editing && document.activeElement === document.body) content.current?.focus()
    wasEditing.current = editing !== null
  }, [editing])
  const shown = words.unknown.slice(0, MAX_SHOWN)
  const suggestionFor = (name: string) => suggestions.find((word) => word.name === name)

  // The reload also runs after a failure, because another window can have changed the word.
  async function change(request: () => Promise<unknown>) {
    const pressed = document.activeElement
    const changed = await write.run(() => request().finally(onChanged))
    // The pressed button goes, and the focus with it. A focus that the person moved meanwhile stays.
    if (changed && [pressed, document.body].includes(document.activeElement)) content.current?.focus()
  }

  function remove({ name }: OwnWord) {
    if (!write.pending && window.confirm(texts.confirmDelete(name))) void change(() => api.deleteWord(name))
  }

  return (
    <div ref={content} role="group" aria-label={texts.title} tabIndex={-1} className="foodie-planer-stack">
      {shown.length === 0 ? (
        <p>{texts.noneUnknown}</p>
      ) : (
        <>
          <h3>{texts.unknown}</h3>
          <ul className="foodie-planer-list">
            {shown.map((name) => (
              <UnknownName
                key={name}
                name={name}
                suggestion={suggestionFor(name)}
                busy={write.pending}
                onAccept={(word) => void change(() => api.setWord(word.name, word.categories))}
                onChoose={() => setEditing({ word: suggestionFor(name) ?? { name, categories: [] }, isNew: true })}
              />
            ))}
          </ul>
          {words.unknown.length > shown.length && (
            <p className="ui-sub">{texts.more(words.unknown.length - shown.length)}</p>
          )}
          <AskAi names={shown} onSuggested={setSuggestions} />
        </>
      )}
      <SaveProblem save={write} />
      {words.own.length > 0 && (
        <>
          <h3>{texts.own}</h3>
          <ul className="foodie-planer-list">
            {words.own.map((word) => (
              <WordRow key={word.name} name={word.name} groups={word.categories}>
                <Btn
                  variant="secondary"
                  size="sm"
                  aria-label={common.editNamed(word.name)}
                  onClick={() => setEditing({ word, isNew: false })}
                >
                  {common.edit}
                </Btn>
                <ActionBtn
                  variant="ghost"
                  aria-label={common.deleteNamed(word.name)}
                  busy={write.pending}
                  onClick={() => remove(word)}
                >
                  {common.delete}
                </ActionBtn>
              </WordRow>
            ))}
          </ul>
        </>
      )}
      <div className="foodie-planer-row">
        <Btn variant="secondary" onClick={() => setEditing({ word: { name: '', categories: [] }, isNew: true })}>
          {texts.add}
        </Btn>
      </div>
      {editing && (
        <WordDialog isNew={editing.isNew} word={editing.word} onClose={() => setEditing(null)} onSaved={onChanged} />
      )}
    </div>
  )
}

type UnknownProps = {
  name: string
  suggestion: OwnWord | undefined
  busy: boolean
  onAccept: (word: OwnWord) => void
  onChoose: () => void
}

function UnknownName({ name, suggestion, busy, onAccept, onChoose }: UnknownProps) {
  const texts = useTexts(WORD_TEXTS)
  return (
    <WordRow name={name} note={suggestion && texts.suggested} groups={suggestion?.categories ?? []}>
      {suggestion && (
        <ActionBtn aria-label={texts.acceptNamed(name)} busy={busy} onClick={() => onAccept(suggestion)}>
          {texts.accept}
        </ActionBtn>
      )}
      <Btn variant="secondary" aria-label={texts.chooseNamed(name)} onClick={onChoose}>
        {texts.choose}
      </Btn>
    </WordRow>
  )
}

type RowProps = { name: string; note?: string; groups: FoodCategory[]; children: ReactNode }

function WordRow({ name, note, groups, children }: RowProps) {
  const labels = useTexts(LABELS).foodGroup
  return (
    <li className="foodie-planer-split">
      <span>
        <strong>{name}</strong> {note && <span className="ui-sub">{note} </span>}
        {groups.map((group) => (
          <Fragment key={group}>
            <Badge>{labels[group]}</Badge>{' '}
          </Fragment>
        ))}
      </span>
      <span className="foodie-planer-row">{children}</span>
    </li>
  )
}

/** Asks the AI for groups. Stores nothing. Without an AI there is one sentence and no button. */
function AskAi({ names, onSuggested }: { names: string[]; onSuggested: (words: OwnWord[]) => void }) {
  const api = usePlanner()
  const texts = useTexts(WORD_TEXTS)
  const { data: ai, reload } = useLoad<AiState>(useCallback(() => api.getAiState(), [api]))
  const question = useAiQuestion(reload)
  const [answer, setAnswer] = useState('')
  if (!ai) return null
  if (ai.state !== 'ready') return <p className="ui-sub">{texts.withAi}</p>
  const request = { names, aiHost: ai.host ?? '' }

  function ask() {
    setAnswer('')
    void question.run(
      (signal) => api.askAboutWords(request, signal),
      (words) => {
        onSuggested(words)
        setAnswer(texts.answered(words.length, names.length))
      },
    )
  }

  return (
    <div className="foodie-planer-row">
      <AiButton
        ai={ai}
        label={texts.ask}
        runningLabel={texts.asking}
        variant="secondary"
        question={question}
        onAsk={ask}
      />
      <span className="ui-sub">{texts.whatIsSent}</span>
      <span role="status">{answer}</span>
    </div>
  )
}
