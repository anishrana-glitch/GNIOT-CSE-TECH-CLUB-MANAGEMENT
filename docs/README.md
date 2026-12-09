# Project Documentation

This directory is the home for project documentation. Some pages describe target behavior; they are not evidence that features or database structures exist. Check the implementation snapshot and decision status before using a proposal as a build contract. Rows marked **Open** require approval; rows marked approved record settled direction.

## Architecture and Product Behavior

1. [Architecture overview](./ARCHITECTURE.md) - system boundaries, layers, security principles, and deployment shape.
2. [User flows](./USER_FLOWS.md) - proposed student, administrator, and public flows with expected outcomes.
3. [Module behavior](./MODULES.md) - module responsibilities, boundaries, dependencies, and key rules.
4. [Conceptual MySQL model](./DATABASE.md) - entities, relationships, invariants, and operational guidance.
5. [Architecture decisions and open questions](./DECISIONS.md) - approved directions and recommendations that still need approval.

## API and implementation guides

- [Notifications API](./NOTIFICATIONS_API.md) - current endpoints, audiences, shared backend service, and local setup/run instructions.
- [Certificate workflows and API](./CERTIFICATES_API.md) - documents the integrated root API, current role checks, SMTP setup, and the remaining template-only permission gap.

## Team and Development

- [Team onboarding](./TEAM_ONBOARDING.md) - internal responsibilities, workstream hierarchy, Git workflow, and MVP scope.
- [Local development setup](./DEVELOPMENT_SETUP.md) - per-developer MySQL setup, migrations, bootstrap, host-run app services, and local data behavior.
- Frontend and backend dependency management is documented in the root [README](../README.md) and [contribution guide](../CONTRIBUTING.md).
- The root `Makefile` provides common setup, development, test, and build targets; run `make help`.

## Documentation Rules

- Treat architecture and data design as proposals until the decisions are approved and recorded.
- Update the relevant flow, module, database, and decision pages together when behavior changes.
- Keep these documents aligned with the implementation; call out implemented, planned, and undecided behavior separately.
- Add future API, deployment, or detailed design documents here only when there is established content to document.
