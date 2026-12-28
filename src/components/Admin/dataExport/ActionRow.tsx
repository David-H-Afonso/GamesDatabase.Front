import type { ReactNode } from 'react'

/** One thing that can be done: what it is, one sentence and its button. The rest stays folded under it. */
export const ActionRow = ({ title, text, more, moreLabel, children }: { title: string; text: string; more?: string[]; moreLabel?: string; children: ReactNode }) => (
	<div className='de-row'>
		<div>
			<h3>{title}</h3>
			<p>{text}</p>
			{more && (
				<details>
					<summary>{moreLabel}</summary>
					<ul>
						{more.map((line) => (
							<li key={line}>{line}</li>
						))}
					</ul>
				</details>
			)}
		</div>
		<div className='de-row__actions'>{children}</div>
	</div>
)
