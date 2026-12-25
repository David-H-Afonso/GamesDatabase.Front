import { useTranslation } from 'react-i18next'
import { Toast } from '@/components/elements/Toast/Toast'
import type { CatalogDeleteError } from '../hooks/catalogDeleteError'

export const CrudDeleteError = ({ error, onClose }: { error: CatalogDeleteError | null; onClose: () => void }) => {
	const { t } = useTranslation()
	// It stays until closed: it says what has to be done first.
	return <Toast isOpen={error !== null} message={error ? t(error.key, { count: error.count }) : ''} type='error' duration={0} onClose={onClose} />
}
