import type { Onboarding } from '../../shared/types'

export type SetupStep = Onboarding['currentStep']

export const SETUP_STEPS: SetupStep[] = ['persons', 'flats', 'profiles', 'done']
