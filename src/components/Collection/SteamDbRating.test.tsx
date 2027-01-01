import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@/test/utils/renderWithProviders'
import { createGame } from '@/test/factories'
import { CollectionGameEditor } from './CollectionGameEditor'

const rating = vi.hoisted(() => vi.fn())
vi.mock('@/services/SteamService/SteamService', () => ({ steamService: { getSteamDbRating: rating } }))

const open = (steamAppId?: number) => {
	const onSave = vi.fn().mockResolvedValue(undefined)
	renderWithProviders(
		<CollectionGameEditor game={createGame({ id: 1, name: 'Vampire Party', critic: undefined, criticProvider: undefined, steamAppId })} onClose={vi.fn()} onSave={onSave} />
	)
	return onSave
}
const button = () => screen.getByRole('button', { name: 'Calcular nota de SteamDB' })

beforeEach(() => rating.mockReset())

it('fills the rating and its source when asked, and saves them with the game', async () => {
	rating.mockResolvedValue({ rating: 74, reviewCount: 20 })
	const onSave = open(5711280)
	expect(rating).not.toHaveBeenCalled()
	await userEvent.click(button())
	expect(await screen.findByText(/20 reseñas de Steam/)).toBeInTheDocument()
	expect(rating).toHaveBeenCalledWith(5711280, expect.any(AbortSignal))
	expect(screen.getByLabelText('Crítica sobre 100')).toHaveValue(74)
	expect(onSave).not.toHaveBeenCalled()
	await userEvent.click(screen.getByRole('button', { name: /^Guardar/ }))
	expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ critic: 74, criticProvider: 'SteamDB' }))
})

it('keeps the form as it was with too few reviews or without Steam', async () => {
	rating.mockResolvedValueOnce({ rating: null, reviewCount: 3 }).mockRejectedValueOnce(new Error('502'))
	open(5711280)
	await userEvent.click(button())
	expect(await screen.findByText(/muy pocas reseñas/)).toBeInTheDocument()
	await userEvent.click(button())
	expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido consultar Steam')
	expect(screen.getByLabelText('Crítica sobre 100')).toHaveValue(null)
})

it('is not offered without a Steam game', () => {
	open()
	expect(screen.queryByRole('button', { name: 'Calcular nota de SteamDB' })).not.toBeInTheDocument()
})
