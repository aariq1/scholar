# Contributing to Scholar

Install the locked dependencies with `npm ci` and start the app with `npm start`.

- `src/main/` owns native windows, local files and the renderer bridge.
- `src/core/` handles workspace state, validation and persistence.
- `src/renderer/` contains the interface. Shared date and theme code lives in `src/shared/`.
- `scripts/` stages and packages the app. `test/` contains unit, desktop and package tests.

Keep changes focused and add regression coverage when behaviour changes. Run `npm test` and `npm run test:e2e` before submitting a change. Run `npm run package` and `npm run test:package` when touching packaging or native startup. Use disposable fixtures and redact personal data from issue reports and screenshots.

Keep original documents, workspace files, build output and credentials outside commits. Scholar is licensed under the [MIT License](LICENSE). Discuss proposed code or asset contributions with the maintainer before submitting them.
