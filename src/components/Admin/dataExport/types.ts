import type { ReactNode } from 'react'
import type { DatabaseDuplicateGroup, analyzeFolders } from '@/services/DataExportService'

export type AskConfirm = (title: string, message: ReactNode, variant?: 'danger' | 'primary') => Promise<boolean>
export type ShowMessage = (text: string, type: 'success' | 'error') => void
export type FolderAnalysisResult = Awaited<ReturnType<typeof analyzeFolders>>
export type { DatabaseDuplicateGroup }
