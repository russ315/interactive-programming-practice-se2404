
import { loadPyodide } from 'pyodide'

type RunRequest = {
  id: number
  code: string
  expectedOutput: string
}

type RunResponse = {
  id: number
  success: boolean
  output: string
  error?: string
  testPassed?: boolean
  expectedOutput?: string
}

const workerScope = self as unknown as {
  onmessage: ((event: MessageEvent<RunRequest>) => void) | null
  postMessage: (message: RunResponse) => void
}

let pyodide: Awaited<ReturnType<typeof loadPyodide>> | null = null

workerScope.onmessage = async (event) => {
  const { id, code, expectedOutput } = event.data

  let output = ''

  try {
    if (!pyodide) {
      pyodide = await loadPyodide()
    }

    pyodide.setStdout({
      batched: (text: string) => {
        output += text + '\n'
      }
    })

    await pyodide.runPythonAsync(code)

    const actual = output.trim()
    const expected = expectedOutput.trim()

    const testPassed = actual === expected

    workerScope.postMessage({
      id,
      success: true,
      output,
      testPassed,
      expectedOutput
    })

  } catch (error) {
    workerScope.postMessage({
      id,
      success: false,
      output,
      error: String(error)
    })
  }
}
