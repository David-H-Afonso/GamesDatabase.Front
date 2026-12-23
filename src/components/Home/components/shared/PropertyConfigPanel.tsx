import React, { useEffect, useState, useCallback, useId } from 'react'
import { useTranslation } from 'react-i18next'
import { useGameStatus, useGamePlatform, useGamePlayWith, useGamePlayedStatus } from '@/hooks'
import { GAME_PROPERTY_FIELDS } from '@/models/api/ImportExport'
import type { ConfigurableGameProperty, GameImportConfig, GameExportConfig, ImportPropertyOverride, ExportPropertyOverride } from '@/models/api/ImportExport'
import './PropertyConfigPanel.scss'

interface Option {
	value: string
	label: string
}

interface PropertyConfigPanelProps {
	/** Whether this panel is used for import or export */
	panelMode: 'import' | 'export'
	/** Current config value */
	config: GameImportConfig | GameExportConfig
	/** Called when the config changes */
	onChange: (config: GameImportConfig | GameExportConfig) => void
	/** Optional label shown above the panel */
	headingLabel?: string
}

const PropertyConfigPanel: React.FC<PropertyConfigPanelProps> = ({ panelMode, config, onChange, headingLabel }) => {
	const { t } = useTranslation()
	const radioGroupId = useId()
	const { fetchActiveStatusList } = useGameStatus()
	const { fetchList: fetchPlatforms } = useGamePlatform()
	const { fetchOptions: fetchPlayWithList } = useGamePlayWith()
	const { fetchActiveList: fetchPlayedStatusList } = useGamePlayedStatus()

	const [statusOptions, setStatusOptions] = useState<Option[]>([])
	const [platformOptions, setPlatformOptions] = useState<Option[]>([])
	const [playWithOptions, setPlayWithOptions] = useState<Option[]>([])
	const [playedStatusOptions, setPlayedStatusOptions] = useState<Option[]>([])

	const normalize = (res: any): any[] => {
		if (!res) return []
		if (Array.isArray(res)) return res
		if (res.data && Array.isArray(res.data)) return res.data
		return []
	}

	const loadOptions = useCallback(async () => {
		try {
			const [st, plat, pw, ps] = await Promise.all([fetchActiveStatusList(), fetchPlatforms(), fetchPlayWithList(), fetchPlayedStatusList()])
			setStatusOptions(normalize(st).map((s: any) => ({ value: String(s.name), label: String(s.name) })))
			setPlatformOptions(normalize(plat).map((p: any) => ({ value: String(p.name), label: String(p.name) })))
			setPlayWithOptions(normalize(pw).map((p: any) => ({ value: String(p.name), label: String(p.name) })))
			setPlayedStatusOptions(normalize(ps).map((p: any) => ({ value: String(p.name), label: String(p.name) })))
		} catch (err) {
			console.error('PropertyConfigPanel: Failed to load options', err)
		}
	}, [fetchActiveStatusList, fetchPlatforms, fetchPlayWithList, fetchPlayedStatusList])

	// Load entity options as soon as we switch to custom mode
	useEffect(() => {
		if (config.mode === 'custom') {
			void loadOptions()
		}
	}, [config.mode, loadOptions])

	// ── Mode toggle (Simple / Custom Cleared / Custom) ─────────────────────────────────

	const handleModeToggle = (newMode: 'simple' | 'priceOnly' | 'custom' | 'customCleared') => {
		if (panelMode === 'import') {
			onChange({ ...config, mode: newMode } as GameImportConfig)
		} else {
			onChange({ ...config, mode: newMode } as GameExportConfig)
		}
	}

	// ── Property mode change ────────────────────────────────────────────────────

	const handlePropertyModeChange = (propKey: ConfigurableGameProperty, newPropMode: string) => {
		if (panelMode === 'import') {
			const importCfg = config as GameImportConfig
			const existing = importCfg.properties?.[propKey]
			const updated: ImportPropertyOverride = {
				...existing,
				mode: newPropMode as ImportPropertyOverride['mode'],
				// Reset customValue when switching away from custom mode
				customValue: newPropMode === 'custom' ? (existing?.customValue ?? null) : undefined,
			}
			onChange({
				...importCfg,
				properties: { ...importCfg.properties, [propKey]: updated },
			} as GameImportConfig)
		} else {
			const exportCfg = config as GameExportConfig
			const updated: ExportPropertyOverride = { mode: newPropMode as ExportPropertyOverride['mode'] }
			onChange({
				...exportCfg,
				properties: { ...exportCfg.properties, [propKey]: updated },
			} as GameExportConfig)
		}
	}

	// ── Custom value change (import only) ───────────────────────────────────────

	const handleCustomValueChange = (propKey: ConfigurableGameProperty, value: string | null) => {
		const importCfg = config as GameImportConfig
		const existing = importCfg.properties?.[propKey]
		onChange({
			...importCfg,
			properties: {
				...importCfg.properties,
				[propKey]: { ...existing, mode: 'custom', customValue: value } as ImportPropertyOverride,
			},
		} as GameImportConfig)
	}

	// ── Helpers ─────────────────────────────────────────────────────────────────

	const getImportPropMode = (propKey: ConfigurableGameProperty): string => {
		const importCfg = config as GameImportConfig
		return importCfg.properties?.[propKey]?.mode ?? 'asImported'
	}

	const getExportPropMode = (propKey: ConfigurableGameProperty): string => {
		const exportCfg = config as GameExportConfig
		return exportCfg.properties?.[propKey]?.mode ?? 'asStored'
	}

	const getCustomValue = (propKey: ConfigurableGameProperty): string => {
		const importCfg = config as GameImportConfig
		return importCfg.properties?.[propKey]?.customValue ?? ''
	}

	// ── Custom value editor ─────────────────────────────────────────────────────

	const renderCustomEditor = (propKey: ConfigurableGameProperty) => {
		const field = GAME_PROPERTY_FIELDS.find((f) => f.key === propKey)
		if (!field || !field.canCustomOnImport) return null

		const currentValue = getCustomValue(propKey)

		const selectEditor = (options: Option[]) => (
			<select
				aria-label={t('home.propertyConfig.ariaCustomValue', { field: field.label })}
				className='pcp__custom-select'
				value={currentValue}
				onChange={(e) => handleCustomValueChange(propKey, e.target.value || null)}>
				<option value=''>{t('home.propertyConfig.dropdownDefault')}</option>
				{options.map((o) => (
					<option key={o.value} value={o.value}>
						{o.label}
					</option>
				))}
			</select>
		)

		switch (field.inputType) {
			case 'status':
				return selectEditor(statusOptions)
			case 'platform':
				return selectEditor(platformOptions)
			case 'playedStatus':
				return selectEditor(playedStatusOptions)
			case 'playWith':
				// Multi-select: store comma-separated names
				return (
					<div className='pcp__custom-multiselect'>
						{playWithOptions.map((o) => {
							const selected = currentValue
								.split(',')
								.map((s) => s.trim())
								.filter(Boolean)
								.includes(o.value)
							return (
								<label key={o.value} className='pcp__custom-multiselect-item'>
									<input
										type='checkbox'
										checked={selected}
										onChange={(e) => {
											const current = currentValue
												.split(',')
												.map((s) => s.trim())
												.filter(Boolean)
											const updated = e.target.checked ? [...current, o.value] : current.filter((v) => v !== o.value)
											handleCustomValueChange(propKey, updated.join(', ') || null)
										}}
									/>
									<span>{o.label}</span>
								</label>
							)
						})}
					</div>
				)
			case 'criticProvider':
				return selectEditor([
					{ value: 'Metacritic', label: t('home.propertyConfig.criticMetacritic') },
					{ value: 'OpenCritic', label: t('home.propertyConfig.criticOpenCritic') },
					{ value: 'SteamDB', label: t('home.propertyConfig.criticSteamDB') },
				])
			case 'number':
				return (
					<input
						type='number'
						className='pcp__custom-input'
						min={field.numberMin}
						max={field.numberMax}
						placeholder={
							field.numberMin !== undefined && field.numberMax !== undefined
								? t('home.propertyConfig.numberPlaceholder', { min: field.numberMin, max: field.numberMax })
								: t('home.propertyConfig.numberPlaceholderGeneric')
						}
						value={currentValue}
						onChange={(e) => handleCustomValueChange(propKey, e.target.value || null)}
					/>
				)
			case 'date':
				return <input type='date' className='pcp__custom-input' value={currentValue} onChange={(e) => handleCustomValueChange(propKey, e.target.value || null)} />
			case 'boolean':
				return selectEditor([
					{ value: 'true', label: t('home.propertyConfig.boolTrue') },
					{ value: 'false', label: t('home.propertyConfig.boolFalse') },
				])
			case 'text':
				return (
					<input
						type='text'
						className='pcp__custom-input'
						placeholder={t('home.propertyConfig.textPlaceholder')}
						value={currentValue}
						onChange={(e) => handleCustomValueChange(propKey, e.target.value || null)}
					/>
				)
			default:
				return null
		}
	}

	// ── Render ──────────────────────────────────────────────────────────────────

	return (
		<div className='pcp'>
			{headingLabel && <p className='pcp__heading'>{headingLabel}</p>}

			{/* Mode toggle */}
			<div className='pcp__mode-toggle'>
				<label className={`pcp__mode-btn ${config.mode === 'simple' ? 'is-active' : ''}`}>
					<input type='radio' name={radioGroupId} checked={config.mode === 'simple'} onChange={() => handleModeToggle('simple')} />
					{panelMode === 'import' ? t('home.propertyConfig.modeAsImported') : t('home.propertyConfig.modeAsStored')}
				</label>
				{panelMode === 'import' && (
					<label className={`pcp__mode-btn ${config.mode === 'priceOnly' ? 'is-active' : ''}`}>
						<input type='radio' name={radioGroupId} checked={config.mode === 'priceOnly'} onChange={() => handleModeToggle('priceOnly')} />
						{t('home.propertyConfig.modePriceOnly')}
					</label>
				)}
				<label className={`pcp__mode-btn ${config.mode === 'customCleared' ? 'is-active' : ''}`}>
					<input type='radio' name={radioGroupId} checked={config.mode === 'customCleared'} onChange={() => handleModeToggle('customCleared')} />
					{t('home.propertyConfig.modeCustomCleared')}
				</label>
				<label className={`pcp__mode-btn ${config.mode === 'custom' ? 'is-active' : ''}`}>
					<input type='radio' name={radioGroupId} checked={config.mode === 'custom'} onChange={() => handleModeToggle('custom')} />
					{t('home.propertyConfig.modeCustom')}
				</label>
			</div>

			{panelMode === 'import' && config.mode === 'priceOnly' && <p className='pcp__mode-desc'>{t('home.propertyConfig.priceOnlyImportDesc')}</p>}

			{/* Explanation for Custom Cleared */}
			{config.mode === 'customCleared' && (
				<p className='pcp__mode-desc'>
					{panelMode === 'export' ? (
						<>
							{t('home.propertyConfig.customClearedExportDesc1')}
							<strong>{t('home.propertyConfig.customClearedExportFields')}</strong>
							{t('home.propertyConfig.customClearedExportDesc2')}
						</>
					) : (
						<>
							{t('home.propertyConfig.customClearedImportDesc1')}
							<strong>{t('home.propertyConfig.customClearedImportFields')}</strong>
							{t('home.propertyConfig.customClearedImportDesc2')}
							<em>{t('home.propertyConfig.customClearedImportFallback')}</em>
							{t('home.propertyConfig.customClearedImportDesc3')}
						</>
					)}
				</p>
			)}

			{/* Per-property configuration (only shown in custom mode) */}
			{config.mode === 'custom' && (
				<table className='pcp__table'>
					<thead>
						<tr>
							<th>{t('home.propertyConfig.tableProperty')}</th>
							<th>{t('home.propertyConfig.tableMode')}</th>
							{panelMode === 'import' && <th>{t('home.propertyConfig.tableCustomValue')}</th>}
						</tr>
					</thead>
					<tbody>
						{GAME_PROPERTY_FIELDS.map((field) => {
							const propMode = panelMode === 'import' ? getImportPropMode(field.key) : getExportPropMode(field.key)

							const modeOptions =
								panelMode === 'import'
									? [
											{ value: 'asImported', label: t('home.propertyConfig.perModeAsImported') },
											...(field.canCleanOnImport ? [{ value: 'clean', label: t('home.propertyConfig.perModeClean') }] : []),
											...(field.canCustomOnImport ? [{ value: 'custom', label: t('home.propertyConfig.perModeCustom') }] : []),
										]
									: [
											{ value: 'asStored', label: t('home.propertyConfig.perModeAsStored') },
											...(field.canCleanOnExport ? [{ value: 'clean', label: t('home.propertyConfig.perModeClean') }] : []),
										]

							return (
								<tr key={field.key} className={`pcp__row ${propMode !== 'asImported' && propMode !== 'asStored' ? 'pcp__row--modified' : ''}`}>
									<td className='pcp__label'>{t(field.key === 'developer' ? 'gallery.detail.studio' : (`home.propertyConfig.fields.${field.key}` as any))}</td>
									<td className='pcp__mode-cell'>
										<select
											aria-label={t('home.propertyConfig.ariaMode', { field: field.label })}
											className='pcp__mode-select'
											value={propMode}
											onChange={(e) => handlePropertyModeChange(field.key, e.target.value)}>
											{modeOptions.map((o) => (
												<option key={o.value} value={o.value}>
													{o.label}
												</option>
											))}
										</select>
									</td>
									{panelMode === 'import' && <td className='pcp__custom-cell'>{propMode === 'custom' ? renderCustomEditor(field.key) : null}</td>}
								</tr>
							)
						})}
					</tbody>
				</table>
			)}
		</div>
	)
}

export default PropertyConfigPanel
