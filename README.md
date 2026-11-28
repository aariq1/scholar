# Scholar

Scholar is a local desktop workspace for academic organisation. It brings subjects, due dates, study notes and existing course files into one place.

## Features

- Organise subjects in custom workspaces with your own folder colours.
- Track homework, deadlines and completion from Home and Homework.
- Manage study tasks, notes and to-do lists.
- Connect directories you already use, browse resources and past papers, and preview PDFs.
- Choose from six themes, each with Light, Dark and System appearance options.
- Export and import workspace structure and display preferences.

Scholar stores the workspace on the device. Connected documents stay in their original folders. Configuration exports share workspace structure and appearance settings.

## Install and run locally

Use Node.js 24 or newer and npm on macOS or Windows.

```sh
npm ci
npm start
```

Scholar uses Electron for the desktop application, PDF.js for PDF previews, Electron Packager for packaging, and Playwright for desktop tests.

## Build and test

```sh
npm test
npm run test:e2e
npm run package
npm run test:package
```

Packages are written to `dist/`. To specify a target, use `npm run package -- darwin arm64` or `npm run package -- win32 x64`. Open `Scholar.app` on macOS or extract the entire Windows package and open `Scholar.exe`. Local macOS packages are ad-hoc signed. See the [release and storage guide](docs/IMPLEMENTATION.md) for platform verification, signing and workspace migration.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) for the project layout and verification workflow.

## Screenshots

Current-release screenshots will be added using a workspace populated with sample data.

## Licensing

Scholar is licensed under the [MIT License](LICENSE). Bundled third-party components retain their respective licences. See [Third-party notices](THIRD_PARTY_NOTICES.md).
