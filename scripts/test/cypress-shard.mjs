// One Cypress process for a group of specs. Writes per-spec results as JSON.
import { writeFileSync } from 'node:fs'
import cypress from 'cypress'

const [baseUrl, report, ...specs] = process.argv.slice(2)
const results = await cypress.run({
	spec: specs.join(','),
	quiet: true,
	config: { baseUrl, screenshotOnRunFailure: false, trashAssetsBeforeRuns: false },
})
if (results.status === 'failed') {
	console.error(results.message)
	process.exit(1)
}
writeFileSync(
	report,
	JSON.stringify(
		results.runs.map((run) => ({
			spec: run.spec.name,
			ms: run.stats.duration ?? 0,
			tests: run.tests.map((test) => ({ title: test.title.join(' > '), state: test.state, ms: test.duration, error: test.displayError })),
		})),
	),
)
process.exit(results.totalFailed ? 1 : 0)
