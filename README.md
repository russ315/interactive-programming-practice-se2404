# Interactive Programming Practice Platform

SE-2404 capstone project for introductory Python practice. The proposed MVP includes 12 browser-based exercises across conditionals, loops, and lists. Learners will run code, inspect failing tests and hints, and save progress in their browser.

[Task board](https://github.com/users/russ315/projects/2)

The PA2 prototype runs one Python exercise and also provides a free-run mode for testing the execution worker.

## Run the PA2 prototype

Requirements: Node.js 22.12 or later and npm.

From the folder containing `package.json`:

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Keep the terminal running while using the app.

To try the production build locally:

```sh
npm run build
npm run preview
```

## Demo walkthrough

1. Open **Count Positive Numbers** and click **Run Python** with the starter code.
   The first failing input is `[0, 2, -1]`, with expected `1` and actual `2`.
   The hint asks whether zero should count as positive.
2. Change `>= 0` to `> 0` and run again. All three tests should pass.
   Reload the page to check that **Progress: Completed** is saved in this browser.
3. Switch to **Free run** to try the original runner. Use `print(2 + 2)` and expected output `4` for a pass.
   An infinite loop such as `while True: pass` should time out after five seconds of execution. Replace it with a valid program and run again to check recovery.

The prototype uses Pyodide in a Web Worker. Exercise tests and hints are stored in `src/exercises/count-positive.json`. Completion is saved in browser localStorage.

## Dependencies and attribution

- [Pyodide licence](https://github.com/pyodide/pyodide/blob/main/LICENSE) includes MPL 2.0 and third-party notices.
- [Python licence](https://docs.python.org/3/license.html) covers the Python runtime included in Pyodide.
- [Vite licence](https://github.com/vitejs/vite/blob/main/LICENSE) is MIT.
- [TypeScript licence](https://github.com/microsoft/TypeScript/blob/main/LICENSE.txt) is Apache 2.0.

See [AI use log](docs/pa2-ai-use.md) for assistance on the PA2 revision.
