# Documentation index

AI rules live in [AGENTS.md](../AGENTS.md). Git and GitHub workflow lives in [CONTRIBUTING.md](../CONTRIBUTING.md). This directory holds project material only. Read only the row the task needs, and only the relevant sections of large files.

| File | Contents | Read it when |
|---|---|---|
| [PRD.md](PRD.md) | Positioning, scope, sitemap, open functional requirements (FR ids), non-functional requirements, technology, open questions | The FR section and scope tier of the feature you build |
| [shipped-requirements.md](shipped-requirements.md) | Functional requirements that are live (FR ids) | The FR row of a shipped feature you change |
| [data-model.md](data-model.md) | Field contract of the implemented tables, draft of planned entities | When reading or changing a table |
| [architecture.md](architecture.md) | Layering, extension points, engineering practices, adoption sequence | When building project structure or deciding whether to abstract |
| [adr/](adr/) | One record per significant technical decision | Before and after a significant technical choice |
| [tech-debt.md](tech-debt.md) | Accepted compromises | Every task; append when you accept a shortcut |
| [article-content-schema.md](article-content-schema.md) | Persisted TipTap node schema and versioning | When changing the editor, renderer, or article content |
| [article-content-test-matrix.md](article-content-test-matrix.md) | Content schema test cases | When adding content nodes or their tests |
| [launch-content.md](launch-content.md) | Owner source content for the v1 homepage and first posts | When changing homepage content |
| [ROADMAP.md](ROADMAP.md) | Release scope, milestone order, and exit conditions | When deciding what the next release contains |
| [engineering/ci-cd.md](engineering/ci-cd.md) | Environments, CI checks, and deployment pipeline | When changing CI, environments, or deployment |
| [engineering/v1-roadmap.md](engineering/v1-roadmap.md) | Finished v1 milestones, scope, and release gates | When checking what v1 promised |
| [engineering/v1.5-roadmap.md](engineering/v1.5-roadmap.md) | Finished v1.5 milestones, scope, and release gates | When checking what v1.5 promised |
| [engineering/v1-release-audit.md](engineering/v1-release-audit.md) | v1 security, privacy, third-party, and accessibility audit results | When closing v1 or revisiting an audited area |
| [engineering/v1-release-validation.md](engineering/v1-release-validation.md) | v1 production measurements and the owner checks that close #19 | When closing v1 or comparing production performance |
| [runbooks/](runbooks/) | Local development and rehearsed deployment, migration, and recovery procedures | When running the site locally or touching a live service |
