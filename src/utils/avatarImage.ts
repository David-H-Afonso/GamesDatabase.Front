/** Side of the stored photo: sharp at the largest size the web shows it. */
const SIDE = 256

/** Turns any picture into a small square photo, cropped from the centre, ready to save with the account. */
export async function avatarFromFile(file: Blob): Promise<string> {
	const picture = await createImageBitmap(file)
	try {
		const side = Math.min(picture.width, picture.height)
		const canvas = document.createElement('canvas')
		canvas.width = canvas.height = SIDE
		const context = canvas.getContext('2d')
		if (!context || !side) throw new Error('unreadable image')
		context.imageSmoothingQuality = 'high'
		context.drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, SIDE, SIDE)
		// A browser that cannot write WebP answers with a PNG, which is also accepted.
		return canvas.toDataURL('image/webp', 0.86)
	} finally {
		picture.close()
	}
}
