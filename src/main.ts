
import './style.css'

let pythonWorker: Worker
let timeoutId: number | undefined
let heartbeatTimer: number | undefined

const TIMEOUT_MS = 5000

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <main class="container">
    <h1>Python Execution POC</h1>
    <p class="description">
      Test Python code using Pyodide and a Web Worker.
    </p>

    <label for="code">Python Code</label>
    <textarea id="code" spellcheck="false">print(2 + 2)</textarea>

    <label for="expected">Expected Output</label>
    <input id="expected" type="text" value="4">

    <button id="run" type="button">Run Python</button>

    <p id="status">Status: Ready</p>
    <p id="heartbeat">Main thread: idle</p>

    <h2>Actual Output</h2>
    <pre id="output">Results will appear here...</pre>

    <h2>Expected Output</h2>
    <pre id="expectedResult">4</pre>
  </main>
`

const codeEditor = document.querySelector<HTMLTextAreaElement>('#code')!
const expectedInput = document.querySelector<HTMLInputElement>('#expected')!
const runButton = document.querySelector<HTMLButtonElement>('#run')!
const status = document.querySelector<HTMLParagraphElement>('#status')!
const output = document.querySelector<HTMLPreElement>('#output')!
const expectedResult = document.querySelector<HTMLPreElement>('#expectedResult')!
const heartbeat = document.querySelector<HTMLParagraphElement>('#heartbeat')!

let requestId = 0

function stopHeartbeat() {
  window.clearInterval(heartbeatTimer)
  heartbeatTimer = undefined
}

function createPythonWorker() {
  pythonWorker = new Worker(
    new URL('./python.worker.ts', import.meta.url),
    { type: 'module' }
  )

  pythonWorker.onmessage = (event) => {
    window.clearTimeout(timeoutId)
    stopHeartbeat()

    const result = event.data

    output.textContent = result.output || '(No output)'

    if (!result.success) {
      status.textContent = 'Status: Execution error'
      output.textContent += '\n' + result.error
    } else if (result.testPassed) {
      status.textContent = 'Status: TEST PASSED'
    } else {
      status.textContent = 'Status: TEST FAILED - Incorrect output'
    }

    runButton.disabled = false
  }

  pythonWorker.onerror = (event) => {
    window.clearTimeout(timeoutId)
    stopHeartbeat()

    status.textContent = 'Status: Worker error'
    output.textContent = event.message
    runButton.disabled = false
  }
}

createPythonWorker()

runButton.addEventListener('click', () => {
  const code = codeEditor.value
  const expectedOutput = expectedInput.value

  requestId++

  status.textContent = 'Status: Running...'
  output.textContent = ''
  expectedResult.textContent = expectedOutput
  runButton.disabled = true

  let heartbeatCount = 0
  heartbeat.textContent = 'Main thread: responsive (0)'

  heartbeatTimer = window.setInterval(() => {
    heartbeatCount++
    heartbeat.textContent =
      'Main thread: responsive (' + heartbeatCount + ')'
  }, 100)

  pythonWorker.postMessage({
    id: requestId,
    code,
    expectedOutput
  })

  timeoutId = window.setTimeout(() => {
    pythonWorker.terminate()
    stopHeartbeat()

    output.textContent = 'Execution exceeded the 5-second limit.'
    status.textContent = 'Status: TIMEOUT'
    runButton.disabled = false

    createPythonWorker()
  }, TIMEOUT_MS)
})
