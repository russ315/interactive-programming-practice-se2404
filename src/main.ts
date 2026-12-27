import './style.css'
import exercise from './exercises/count-positive.json'
import type { CaseResult, RunRequest, WorkerResponse } from './python-protocol'

const TIMEOUT_MS = 5000
const STARTUP_TIMEOUT_MS = 30000
const PROGRESS_KEY = 'capstone:progress'

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="container">
    <h1>Python Execution PoC</h1>
    <label for="mode">Mode</label>
    <select id="mode">
      <option value="exercise">Count Positive Numbers</option>
      <option value="free">Free run</option>
    </select>
    <section id="exerciseDetails">
      <h2 id="exerciseTitle"></h2>
      <p id="exerciseDescription"></p>
      <p id="progress"></p>
    </section>
    <label for="code">Python Code</label>
    <textarea id="code" spellcheck="false"></textarea>
    <div id="freeOptions" hidden>
      <label for="expected">Expected Output</label>
      <input id="expected" type="text" value="4">
    </div>
    <button id="run" type="button">Run Python</button>
    <p id="status" role="status">Status: Ready</p>
    <p id="heartbeat">Main thread: idle</p>
    <section id="results" aria-label="Results" hidden>
      <h2 id="resultTitle">Test results</h2>
      <pre id="output"></pre>
      <p id="hint" hidden></p>
    </section>
  </main>
`

const mode = document.querySelector<HTMLSelectElement>('#mode')!
const codeEditor = document.querySelector<HTMLTextAreaElement>('#code')!
const expectedInput = document.querySelector<HTMLInputElement>('#expected')!
const runButton = document.querySelector<HTMLButtonElement>('#run')!
const status = document.querySelector<HTMLParagraphElement>('#status')!
const output = document.querySelector<HTMLPreElement>('#output')!
const hint = document.querySelector<HTMLParagraphElement>('#hint')!
const heartbeat = document.querySelector<HTMLParagraphElement>('#heartbeat')!
const progress = document.querySelector<HTMLParagraphElement>('#progress')!
const exerciseDetails = document.querySelector<HTMLElement>('#exerciseDetails')!
const freeOptions = document.querySelector<HTMLElement>('#freeOptions')!
const results = document.querySelector<HTMLElement>('#results')!
const resultTitle = document.querySelector<HTMLHeadingElement>('#resultTitle')!

document.querySelector('#exerciseTitle')!.textContent = exercise.title
document.querySelector('#exerciseDescription')!.textContent = exercise.description

let pythonWorker: Worker | undefined
let workerReady = false
let pending: RunRequest | undefined
let timeoutId: number | undefined
let heartbeatTimer: number | undefined

type Mode = RunRequest['mode']
const drafts = { exercise: exercise.starterCode, free: 'print(2 + 2)' }
let currentMode: Mode = 'exercise'
codeEditor.value = drafts.exercise

function readProgress(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? 'null')
    if (saved?.version === 1 && Array.isArray(saved.completedExercises)) {
      return saved.completedExercises.filter((id: unknown) => typeof id === 'string')
    }
  } catch {
    // The exercise is still usable when browser storage is unavailable.
  }
  return []
}

function renderProgress() {
  progress.textContent = readProgress().includes(exercise.id)
    ? 'Progress: Completed'
    : 'Progress: Not completed'
}

function saveCompletion() {
  try {
    const completedExercises = [...new Set([...readProgress(), exercise.id])]
    localStorage.setItem(PROGRESS_KEY, JSON.stringify({ version: 1, completedExercises }))
    renderProgress()
  } catch {
    progress.textContent = 'Progress: Completed in this session. Browser storage is unavailable.'
  }
}

function finishRun() {
  window.clearTimeout(timeoutId)
  window.clearInterval(heartbeatTimer)
  pending = undefined
  runButton.disabled = false
  mode.disabled = false
}

function resetWorker() {
  pythonWorker?.terminate()
  pythonWorker = undefined
  workerReady = false
}

function showResult(title: string, details: string) {
  resultTitle.textContent = title
  output.textContent = details
  results.hidden = false
}

function showExerciseResult(cases: CaseResult[]) {
  const failedIndex = cases.findIndex((test) => !test.passed)
  const passedCount = cases.filter((test) => test.passed).length
  const summary = cases.map((test, index) => `Test ${index + 1}: ${test.passed ? 'PASS' : 'FAIL'}`)
  status.textContent = `Status: ${passedCount}/${cases.length} tests passed`

  if (failedIndex === -1) {
    saveCompletion()
  } else {
    const failedTest = exercise.tests[failedIndex]!
    summary.push(
      '',
      `First failing input: ${JSON.stringify(failedTest.input)}`,
      `Expected: ${failedTest.expected}`,
      `Actual: ${cases[failedIndex]!.actual}`,
    )
    hint.textContent = `Hint: ${failedTest.hint}`
    hint.hidden = false
  }

  showResult('Test results', summary.join('\n'))
}

function startExecution() {
  if (!pending || !pythonWorker) return
  window.clearTimeout(timeoutId)
  status.textContent = 'Status: Running...'
  let ticks = 0
  heartbeat.textContent = 'Main thread: responsive (0)'
  heartbeatTimer = window.setInterval(() => {
    heartbeat.textContent = `Main thread: responsive (${++ticks})`
  }, 100)

  timeoutId = window.setTimeout(() => {
    resetWorker()
    finishRun()
    status.textContent = 'Status: TIMEOUT'
    showResult('Execution limit', 'Execution exceeded the 5-second limit. Run again to start a new worker.')
  }, TIMEOUT_MS)
  pythonWorker.postMessage(pending)
}

function showWorkerFailure(message: string) {
  resetWorker()
  finishRun()
  status.textContent = 'Status: Worker error'
  showResult('Worker error', message)
}

function createPythonWorker() {
  const worker = new Worker(new URL('./python.worker.ts', import.meta.url), { type: 'module' })
  pythonWorker = worker
  worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
    if (worker !== pythonWorker) return
    switch (data.type) {
      case 'ready':
        workerReady = true
        startExecution()
        return
      case 'initialization-error':
        showWorkerFailure(data.message)
        return
      case 'execution-error':
        status.textContent = 'Status: Execution error'
        showResult('Execution error', [data.output.trim(), data.message].filter(Boolean).join('\n'))
        break
      case 'free-result': {
        const expected = pending?.mode === 'free' ? pending.expectedOutput : ''
        status.textContent = data.passed ? 'Status: TEST PASSED' : 'Status: TEST FAILED - Incorrect output'
        showResult('Output comparison', `Actual: ${data.output.trim() || '(No output)'}\nExpected: ${expected}`)
        break
      }
      case 'exercise-result':
        showExerciseResult(data.cases)
        break
    }
    finishRun()
  }
  worker.onerror = (event) => {
    if (worker === pythonWorker) showWorkerFailure(event.message)
  }
}

mode.addEventListener('change', () => {
  drafts[currentMode] = codeEditor.value
  currentMode = mode.value === 'free' ? 'free' : 'exercise'
  codeEditor.value = drafts[currentMode]
  exerciseDetails.hidden = currentMode !== 'exercise'
  freeOptions.hidden = currentMode !== 'free'
  results.hidden = true
  hint.hidden = true
  status.textContent = 'Status: Ready'
  heartbeat.textContent = 'Main thread: idle'
})

runButton.addEventListener('click', () => {
  pending = currentMode === 'exercise'
    ? { type: 'run', mode: 'exercise', code: codeEditor.value, functionName: exercise.functionName, tests: exercise.tests }
    : { type: 'run', mode: 'free', code: codeEditor.value, expectedOutput: expectedInput.value }

  runButton.disabled = true
  mode.disabled = true
  results.hidden = true
  hint.hidden = true
  if (workerReady) {
    startExecution()
    return
  }

  status.textContent = 'Status: Loading Python...'
  heartbeat.textContent = 'Main thread: idle'
  try {
    createPythonWorker()
    timeoutId = window.setTimeout(() => showWorkerFailure('Python did not initialize within 30 seconds.'), STARTUP_TIMEOUT_MS)
  } catch (error) {
    showWorkerFailure(String(error))
  }
})

renderProgress()
