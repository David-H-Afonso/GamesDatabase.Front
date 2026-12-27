export const localReleaseTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
