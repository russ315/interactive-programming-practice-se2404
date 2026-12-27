import { loadPyodide } from 'pyodide'
import type { CaseResult, RunRequest, WorkerResponse } from './python-protocol'

const worker = self as unknown as {
  onmessage: ((event: MessageEvent<RunRequest>) => void) | null
  postMessage: (message: WorkerResponse) => void
}

const indexURL = import.meta.env.PROD
  ? new URL('pyodide/', new URL(import.meta.env.BASE_URL, self.location.origin)).href
  : undefined

const runtime = loadPyodide({ indexURL })
void runtime.then(
  () => worker.postMessage({ type: 'ready' }),
  (error: unknown) => worker.postMessage({ type: 'initialization-error', message: String(error) }),
)

worker.onmessage = async ({ data: request }) => {
  const python = await runtime
  const scope = python.toPy(new Map<string, string>([['source', request.code]]))
  let output = ''
  python.setStdout({ batched: (text) => { output += text + '\n' } })

  try {
    if (request.mode === 'free') {
      await python.runPythonAsync(sourceRunner, { globals: scope })
      worker.postMessage({
        type: 'free-result',
        output,
        passed: output.trim() === request.expectedOutput.trim(),
      })
    } else {
      scope.set('case_data', JSON.stringify(request.tests))
      scope.set('function_name', request.functionName)
      const results: string = python.runPython(exerciseRunner, { globals: scope })
      worker.postMessage({ type: 'exercise-result', cases: JSON.parse(results) as CaseResult[] })
    }
  } catch (error) {
    worker.postMessage({ type: 'execution-error', message: String(error), output })
  } finally {
    scope.destroy()
  }
}

const sourceRunner = `exec(compile(source, "<learner code>", "exec"), {"__name__": "__main__"})`

const exerciseRunner = `
import json

learner = {"__name__": "__main__"}
exec(compile(source, "<learner code>", "exec"), learner)
solve = learner.get(function_name)
if not callable(solve):
    raise ValueError(f"Define the function {function_name}(numbers).")

results = []
for test in json.loads(case_data):
    actual = solve(test["input"])
    expected = test["expected"]
    results.append({
        "actual": repr(actual),
        "passed": type(actual) is type(expected) and actual == expected,
    })
json.dumps(results)
`
