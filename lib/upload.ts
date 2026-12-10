import * as FileSystem from 'expo-file-system/legacy'
import * as Sharing from 'expo-sharing'
import { ApiError, authHeaders } from '@/lib/api'
import { AppConfig } from '@/constants/app-config'

// Uploads a file from the phone (a zip, a cover or banner) the same way the website does: the raw bytes in a PUT.

export async function uploadFile<T = any>(path: string, fileUri: string, onProgress?: (p: number) => void): Promise<T> {
  const headers = { ...(await authHeaders()), 'content-type': 'application/octet-stream', accept: 'application/json' }
  const task = FileSystem.createUploadTask(
    `${AppConfig.apiUrl}${path}`,
    fileUri,
    { httpMethod: 'PUT', uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT, headers },
    (e) => e.totalBytesExpectedToSend > 0 && onProgress?.(e.totalBytesSent / e.totalBytesExpectedToSend),
  )
  let res: FileSystem.FileSystemUploadResult | null | undefined
  try {
    res = await task.uploadAsync()
  } catch {
    throw new ApiError('Upload failed. Check your connection and try again.', 0)
  }
  if (!res) throw new ApiError('Upload stopped.', 0)
  let data: any = {}
  try {
    data = JSON.parse(res.body)
  } catch {
    // not json
  }
  if (res.status < 200 || res.status >= 300) throw new ApiError(data.error || (res.status === 413 ? 'The server refused this file size.' : 'Upload failed. Try again.'), res.status)
  return data as T
}

/** Downloads a signed-in file (like a holder snapshot CSV) and opens the phone's share sheet to save or send it. */
export async function downloadAndShare(path: string, fileName: string, mimeType = 'text/csv') {
  const to = `${FileSystem.cacheDirectory}${fileName}`
  const res = await FileSystem.downloadAsync(`${AppConfig.apiUrl}${path}`, to, { headers: await authHeaders() })
  if (res.status < 200 || res.status >= 300) {
    let msg = 'Download failed'
    try {
      msg = JSON.parse(await FileSystem.readAsStringAsync(to)).error || msg
    } catch {
      // not json
    }
    throw new ApiError(msg, res.status)
  }
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(res.uri, { mimeType, dialogTitle: fileName })
  return res.uri
}

/** Reads a picked text file (a CSV of wallets). */
export const readText = (uri: string) => FileSystem.readAsStringAsync(uri)
