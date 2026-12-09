# Project Documentation

This directory is the home for project documentation. The architecture pages below describe a proposed target design for team review; they are not evidence that the features or database already exist. Decisions marked **Proposed** require project approval before implementation.

## Architecture and Product Behavior

1. [Architecture overview](./ARCHITECTURE.md) - system boundaries, layers, security principles, and deployment shape.
2. [User flows](./USER_FLOWS.md) - proposed student, administrator, and public flows with expected outcomes.
3. [Module behavior](./MODULES.md) - module responsibilities, boundaries, dependencies, and key rules.
4. [Conceptual MySQL model](./DATABASE.md) - entities, relationships, invariants, and operational guidance.
5. [Open decisions](./DECISIONS.md) - recommendations that need approval before they become implementation contracts.

## Implemented API Guides

- [Notifications API](./NOTIFICATIONS_API.md) - current endpoints, audiences, shared backend service, and local setup/run instructions.
- [Certificates API](./CERTIFICATES_API.md) - integrated certificate workflows, storage and SMTP configuration, and endpoint groups.

## Team and Development

- [Team onboarding](./TEAM_ONBOARDING.md) - internal responsibilities, workstream hierarchy, Git workflow, and MVP scope.
- Frontend and backend dependency management is documented in the root [README](../README.md) and [contribution guide](../CONTRIBUTING.md).
- The root `Makefile` provides common setup, development, test, and build targets; run `make help`.

## Documentation Rules

- Treat architecture and data design as proposals until the decisions are approved and recorded.
- Update the relevant flow, module, database, and decision pages together when behavior changes.
- Keep these documents aligned with the implementation; call out implemented, planned, and undecided behavior separately.
- Add future API, deployment, or detailed design documents here only when there is established content to document.
