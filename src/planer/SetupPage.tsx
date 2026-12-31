import { Card, PageHead } from '@rbe/orgme-ui'
import { useCallback, useState } from 'react'
import type { OnboardingPatch } from '../../shared/types'
import { useTexts } from '../language'
import { COMMON } from './common.texts'
import { plannerPage, usePlanner } from './page'
import { ActionBtn, LoadView, SaveProblem } from './parts'
import { SetupFlats } from './SetupFlats'
import { SetupPersons } from './SetupPersons'
import { SetupProfiles } from './SetupProfiles'
import { SETUP_TEXTS } from './setup.texts'
import { SETUP_STEPS, type SetupStep } from './setupSteps'
import { SetupSummary } from './SetupSummary'
import { useLoad } from './useLoad'
import { useSave } from './useSave'

function Setup() {
  const api = usePlanner()
  const texts = useTexts(SETUP_TEXTS)
  const common = useTexts(COMMON)
  const load = useLoad(
    useCallback(async () => {
      const [onboarding, persons, flats, profiles] = await Promise.all([
        api.getOnboarding(),
        api.listPersons(),
        api.listFlats(),
        api.listProfiles(),
      ])
      return { onboarding, persons, flats, profiles }
    }, [api]),
  )
  const progress = useSave()
  // Set by the person; null means the step that the server holds, so that a reload resumes there.
  const [visited, setVisited] = useState<SetupStep | null>(null)
  const step = visited ?? load.data?.onboarding.currentStep ?? 'persons'
  const index = SETUP_STEPS.indexOf(step)

  function goTo(next: SetupStep) {
    // Inside the write: a press while another write runs changes nothing.
    void progress.run(() => {
      setVisited(next)
      return api.updateOnboarding({ currentStep: next })
    })
  }

  async function settle(patch: OnboardingPatch) {
    if (await progress.run(() => api.updateOnboarding(patch))) window.location.replace('woche')
  }

  return (
    <>
      <PageHead title={texts.title} sub={texts.steps[step].hint}>
        <ActionBtn variant="secondary" busy={progress.pending} onClick={() => void settle({ status: 'skipped' })}>
          {texts.skip}
        </ActionBtn>
      </PageHead>
      <ol className="ernaehrung-planer-steps" aria-label={texts.stepList}>
        {SETUP_STEPS.map((each, at) => (
          <li key={each} aria-current={each === step ? 'step' : undefined}>
            {texts.steps[each].label}
            {at < index && ` ${texts.done}`}
          </li>
        ))}
      </ol>
      <SaveProblem save={progress} />
      <LoadView load={load}>
        {({ persons, flats, profiles }) => (
          <>
            <Card title={texts.steps[step].heading}>
              {step === 'persons' && <SetupPersons persons={persons} onSaved={load.reload} />}
              {step === 'flats' && <SetupFlats flats={flats} onSaved={load.reload} />}
              {step === 'profiles' && <SetupProfiles persons={persons} profiles={profiles} onSaved={load.reload} />}
              {step === 'done' && <SetupSummary persons={persons} flats={flats} profiles={profiles} />}
            </Card>
            <div className="ernaehrung-planer-row">
              {step === 'done' ? (
                <>
                  <ActionBtn variant="secondary" busy={progress.pending} onClick={() => goTo('persons')}>
                    {texts.again}
                  </ActionBtn>
                  <ActionBtn
                    busy={progress.pending}
                    onClick={() => void settle({ currentStep: 'done', status: 'completed' })}
                  >
                    {common.toWeek}
                  </ActionBtn>
                </>
              ) : (
                <>
                  <ActionBtn
                    variant="secondary"
                    busy={progress.pending}
                    idle={index === 0}
                    onClick={() => goTo(SETUP_STEPS[index - 1])}
                  >
                    {texts.back}
                  </ActionBtn>
                  <ActionBtn busy={progress.pending} onClick={() => goTo(SETUP_STEPS[index + 1])}>
                    {texts.next}
                  </ActionBtn>
                </>
              )}
            </div>
          </>
        )}
      </LoadView>
    </>
  )
}

export const SetupPage = plannerPage(Setup)
