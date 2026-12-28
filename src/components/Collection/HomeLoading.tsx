import { useTranslation } from 'react-i18next'
import type { HomeShapeRow } from '@/utils/homeShape'

/** The Home that is about to appear, with its own headings and sizes, so nothing jumps when the games arrive. */
export const HomeLoading = ({ rows }: { rows: HomeShapeRow[] }) => {
	const { t } = useTranslation()
	const blanks = (count: number, most: number) => Array.from({ length: Math.min(Math.max(count, 1), most) }, (_, index) => index)
	const heading = (title: string) => <div className='gdb-section-heading'>{title ? <h2>{title}</h2> : <i className='gdb-home-loading__line' />}</div>
	return (
		<div className='gdb-home-loading' role='status' aria-label={t('gallery.common.loading')}>
			<div className='gdb-home-sections' aria-hidden='true'>
				{rows.map((row, index) =>
					row.kind === 'lead' ? (
						<section className='gdb-home-playing' key={index}>
							{heading(row.title)}
							<div className={`gdb-playing-layout${row.count > 1 ? '' : ' is-single'}`}>
								<div className='gdb-home-spotlight gdb-home-loading__block' />
								{row.count > 1 && (
									<div className='gdb-playing-list'>
										<div className='gdb-playing-list__games'>
											{blanks(row.count, 6).map((item) => (
												<div className='gdb-playing-list__game' key={item}>
													<span className='gdb-playing-list__cover' />
													<i className='gdb-home-loading__line' />
												</div>
											))}
										</div>
									</div>
								)}
							</div>
						</section>
					) : row.kind === 'summary' ? (
						<section className='gdb-home-summary' key={index}>
							{heading(row.title)}
							<div className='gdb-home-loading__summary' />
						</section>
					) : (
						<section className='gdb-home-shelf' key={index}>
							{heading(row.title)}
							<div className={`gdb-home-rail presentation-${row.kind}`}>
								{blanks(row.count, 8).map((item) => (
									<div className={`gdb-home-game ${row.kind === 'cards' ? 'is-landscape' : 'is-cover'}`} key={item}>
										<div className='gdb-home-game__art gdb-home-loading__block' />
										<i className='gdb-home-loading__line' />
									</div>
								))}
							</div>
						</section>
					)
				)}
			</div>
		</div>
	)
}
