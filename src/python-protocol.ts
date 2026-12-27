export type ExerciseTest = {
  input: number[]
  expected: number
  hint: string
}

export type RunRequest = {
  type: 'run'
  code: string
} & (
  | { mode: 'free'; expectedOutput: string }
  | { mode: 'exercise'; functionName: string; tests: ExerciseTest[] }
)

export type CaseResult = {
  actual: string
  passed: boolean
}

export type WorkerResponse =
  | { type: 'ready' }
  | { type: 'initialization-error'; message: string }
  | { type: 'execution-error'; message: string; output: string }
  | { type: 'free-result'; output: string; passed: boolean }
  | { type: 'exercise-result'; cases: CaseResult[] }
