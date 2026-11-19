# Review workflow revision-anchor E2E fixture

This temporary PR exists only to verify the merged Reviewer Bot workflow.
It must be closed after verification and must never be merged.

Revision A is the reviewed snapshot. A later fixture-only commit will advance
PR HEAD before a COMMENT review is submitted against revision A.

No application source, workflow, or agent instruction is changed by this fixture.

Revision B advances PR HEAD after revision A was examined. This extra paragraph
is deliberately outside the review scope submitted against revision A.
