# Contributing to Lifekeeper

## Set up a development workspace

Fork the repository, clone your fork and follow the [development guide](docs/development.md). Use an isolated database and synthetic documents. The [test fixtures](docs/testing/test-fixtures) include two versions of a policy and a scanned receipt.

The [architecture guide](docs/architecture.md) traces a document from upload through review and confirmation. The [workspace map](docs/usage.md#workspace-map) links each screen to its implementation.

## Make a change

1. Create a branch for one change.
2. Follow the existing TypeScript and React patterns. Validate API inputs, check workspace permissions on the server and keep credentials and document contents out of logs.
3. Add a test for the behavior you changed. For user interface work, check keyboard access, focus and narrow layouts. For database changes, include the Prisma migration and verify it against disposable data.
4. Run the relevant [automated and manual checks](docs/testing/README.md). Include any checks you could not run in the pull request.

## Submit a pull request

Use a descriptive [Conventional Commit](https://www.conventionalcommits.org/) message. Explain the problem, the change and how you tested it. Include screenshots with synthetic data for visual changes. Link related [issues](https://github.com/Ved052007/lifekeeper/issues).

Keep feedback respectful and focused on the work. Contributions are licensed under the [MIT License](LICENSE).
