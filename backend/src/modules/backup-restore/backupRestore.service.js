import crypto from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import mongoose from 'mongoose'
import { BackupJob } from '../../models/backupJob.model.js'
import { BackupSetting } from '../../models/backupSetting.model.js'
import { createAuditLog } from '../audit-security/auditSecurity.service.js'

export const BACKUP_TYPES = ['Zip Backup']

export const DEFAULT_BACKUP_SETTINGS = {
  scheduleEnabled: true,
  scheduleFrequency: 'daily',
  scheduleTime: '02:00',
  retentionDays: 30,
  backupDirectory: 'storage/backups'
}

const ZIP_BACKUP_TYPE = 'Zip Backup'

const toId = (value) => String(value || '')

const actorName = (actor = {}) => actor.actorName || actor.name || 'Super Admin'

const createHttpError = (statusCode, message) => Object.assign(new Error(message), { statusCode })

const normalizeString = (value, fallback = '') => String(value ?? fallback).trim()

const normalizeBackupDirectory = (value) => {
  const text = normalizeString(value, DEFAULT_BACKUP_SETTINGS.backupDirectory).replace(/\\/g, '/')
  if (!text || text.includes('..') || path.isAbsolute(text) || text.includes('://')) {
    return DEFAULT_BACKUP_SETTINGS.backupDirectory
  }
  return text
}

const normalizeSettings = (input = {}) => {
  const source = input && typeof input === 'object' ? input : {}
  return {
    scheduleEnabled: source.scheduleEnabled === undefined ? DEFAULT_BACKUP_SETTINGS.scheduleEnabled : Boolean(source.scheduleEnabled),
    scheduleFrequency: ['hourly', 'daily', 'weekly', 'monthly'].includes(source.scheduleFrequency) ? source.scheduleFrequency : DEFAULT_BACKUP_SETTINGS.scheduleFrequency,
    scheduleTime: normalizeString(source.scheduleTime, DEFAULT_BACKUP_SETTINGS.scheduleTime),
    retentionDays: Math.max(Number(source.retentionDays) || DEFAULT_BACKUP_SETTINGS.retentionDays, 1),
    backupDirectory: normalizeBackupDirectory(source.backupDirectory)
  }
}

const buildChecksum = (buffer) => crypto.createHash('sha256').update(buffer).digest('hex')

const crcTable = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    table[n] = c >>> 0
  }
  return table
})()

const crc32 = (buffer) => {
  let crc = 0xffffffff
  for (const byte of buffer) {
    crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

const createZipBuffer = (files = []) => {
  const localParts = []
  const centralParts = []
  let offset = 0

  files.forEach((file) => {
    const name = Buffer.from(file.name.replace(/\\/g, '/'))
    const content = Buffer.isBuffer(file.content) ? file.content : Buffer.from(String(file.content || ''))
    const checksum = crc32(content)

    const localHeader = Buffer.alloc(30)
    localHeader.writeUInt32LE(0x04034b50, 0)
    localHeader.writeUInt16LE(20, 4)
    localHeader.writeUInt16LE(0, 6)
    localHeader.writeUInt16LE(0, 8)
    localHeader.writeUInt16LE(0, 10)
    localHeader.writeUInt16LE(0, 12)
    localHeader.writeUInt32LE(checksum, 14)
    localHeader.writeUInt32LE(content.length, 18)
    localHeader.writeUInt32LE(content.length, 22)
    localHeader.writeUInt16LE(name.length, 26)
    localHeader.writeUInt16LE(0, 28)

    localParts.push(localHeader, name, content)

    const centralHeader = Buffer.alloc(46)
    centralHeader.writeUInt32LE(0x02014b50, 0)
    centralHeader.writeUInt16LE(20, 4)
    centralHeader.writeUInt16LE(20, 6)
    centralHeader.writeUInt16LE(0, 8)
    centralHeader.writeUInt16LE(0, 10)
    centralHeader.writeUInt16LE(0, 12)
    centralHeader.writeUInt16LE(0, 14)
    centralHeader.writeUInt32LE(checksum, 16)
    centralHeader.writeUInt32LE(content.length, 20)
    centralHeader.writeUInt32LE(content.length, 24)
    centralHeader.writeUInt16LE(name.length, 28)
    centralHeader.writeUInt16LE(0, 30)
    centralHeader.writeUInt16LE(0, 32)
    centralHeader.writeUInt16LE(0, 34)
    centralHeader.writeUInt16LE(0, 36)
    centralHeader.writeUInt32LE(0, 38)
    centralHeader.writeUInt32LE(offset, 42)
    centralParts.push(centralHeader, name)

    offset += localHeader.length + name.length + content.length
  })

  const centralDirectoryStart = offset
  const centralDirectorySize = centralParts.reduce((total, part) => total + part.length, 0)
  const endRecord = Buffer.alloc(22)
  endRecord.writeUInt32LE(0x06054b50, 0)
  endRecord.writeUInt16LE(0, 4)
  endRecord.writeUInt16LE(0, 6)
  endRecord.writeUInt16LE(files.length, 8)
  endRecord.writeUInt16LE(files.length, 10)
  endRecord.writeUInt32LE(centralDirectorySize, 12)
  endRecord.writeUInt32LE(centralDirectoryStart, 16)
  endRecord.writeUInt16LE(0, 20)

  return Buffer.concat([...localParts, ...centralParts, endRecord])
}

const safeFileName = (value = '') => normalizeString(value, 'collection').replace(/[^a-z0-9._-]/gi, '_')

const getCollectionBackupFiles = async () => {
  const db = mongoose.connection.db
  if (!db) {
    const manifest = { collections: [], totalCollections: 0, totalDocuments: 0, generatedAt: new Date().toISOString() }
    return { manifest, files: [{ name: 'manifest.json', content: JSON.stringify(manifest, null, 2) }] }
  }

  const collectionInfos = await db.listCollections().toArray()
  const collectionFiles = []
  const manifestCollections = []

  for (const info of collectionInfos) {
    const documents = await db.collection(info.name).find({}).toArray()
    const fileName = `collections/${safeFileName(info.name)}.json`
    const content = JSON.stringify(documents, null, 2)
    collectionFiles.push({ name: fileName, content })
    manifestCollections.push({
      name: info.name,
      file: fileName,
      documents: documents.length,
      bytes: Buffer.byteLength(content)
    })
  }

  const manifest = {
    databaseName: mongoose.connection.name || '',
    generatedAt: new Date().toISOString(),
    totalCollections: manifestCollections.length,
    totalDocuments: manifestCollections.reduce((total, collection) => total + collection.documents, 0),
    collections: manifestCollections.sort((a, b) => a.name.localeCompare(b.name))
  }

  return {
    manifest,
    files: [
      { name: 'manifest.json', content: JSON.stringify(manifest, null, 2) },
      ...collectionFiles
    ]
  }
}

const resolveBackupDirectory = (settings) => path.resolve(process.cwd(), settings.backupDirectory || DEFAULT_BACKUP_SETTINGS.backupDirectory)

const getZipFileNameFromJob = (job = {}) => {
  const manifestFileName = normalizeString(job.manifest?.zipFile, '')
  const localFileName = normalizeString(job.fileUrl, '').startsWith('local://backups/')
    ? normalizeString(job.fileUrl, '').split('/').filter(Boolean).at(-1)
    : ''
  const fileName = path.basename(manifestFileName || localFileName || '')
  if (!fileName || !fileName.toLowerCase().endsWith('.zip')) {
    throw createHttpError(404, 'Backup ZIP file is not available for this job')
  }
  return fileName
}

const toBackupPayload = (job) => ({
  id: toId(job._id),
  _id: toId(job._id),
  group: 'Backup',
  type: job.type,
  mode: job.mode,
  scope: job.scope,
  target: job.target,
  status: job.status,
  details: job.details,
  fileUrl: job.fileUrl,
  fileSize: job.fileSize,
  checksum: job.checksum,
  encrypted: job.encrypted,
  storageProvider: job.storageProvider,
  manifest: job.manifest || {},
  actor: job.createdByName || 'System',
  dateTime: job.dateTime || job.createdAt,
  startedAt: job.startedAt,
  completedAt: job.completedAt
})

const ensureBackupSettingsDocument = async () => {
  let setting = await BackupSetting.findOne({ scope: 'platform' })
  if (!setting) {
    setting = await BackupSetting.create({
      scope: 'platform',
      settings: DEFAULT_BACKUP_SETTINGS,
      updatedByName: 'System'
    })
    await createAuditLog({
      actor: { actorName: 'System' },
      category: 'Configuration Changes',
      module: 'Backup',
      action: 'BACKUP_SETTINGS_INITIALIZED',
      description: 'Default Backup settings were created.',
      targetType: 'backup_settings',
      targetId: toId(setting._id),
      after: setting.settings,
      severity: 'medium'
    })
    return setting
  }

  const normalized = normalizeSettings({ ...DEFAULT_BACKUP_SETTINGS, ...(setting.settings || {}) })
  if (JSON.stringify(normalized) !== JSON.stringify(setting.settings || {})) {
    setting.settings = normalized
    setting.markModified('settings')
    await setting.save()
  }
  return setting
}

export const getBackupSettings = async () => {
  const setting = await ensureBackupSettingsDocument()
  return {
    data: {
      id: toId(setting._id),
      value: normalizeSettings(setting.settings || {}),
      backupTypes: BACKUP_TYPES,
      updatedAt: setting.updatedAt,
      updatedByName: setting.updatedByName
    }
  }
}

export const updateBackupSettings = async (payload = {}, actor = {}, requestMeta = {}) => {
  const setting = await ensureBackupSettingsDocument()
  const before = normalizeSettings(setting.settings || {})
  const next = normalizeSettings(payload.value || payload.settings || payload)
  setting.settings = next
  setting.updatedBy = actor.userId || null
  setting.updatedByName = actorName(actor)
  setting.markModified('settings')
  await setting.save()

  await createAuditLog({
    actor,
    requestMeta,
    category: 'Configuration Changes',
    module: 'Backup',
    action: 'BACKUP_SETTINGS_UPDATED',
    description: 'Backup settings were updated.',
    targetType: 'backup_settings',
    targetId: toId(setting._id),
    before,
    after: next,
    severity: 'medium'
  })

  return {
    data: {
      id: toId(setting._id),
      value: next,
      updatedAt: setting.updatedAt,
      updatedByName: setting.updatedByName
    },
    message: 'Backup settings saved successfully'
  }
}

export const runBackup = async (payload = {}, actor = {}, requestMeta = {}) => {
  const settings = normalizeSettings((await ensureBackupSettingsDocument()).settings || {})
  const type = ZIP_BACKUP_TYPE
  const mode = 'manual'
  const target = normalizeString(payload.target, 'platform-data.zip')
  const startedAt = new Date()

  const { manifest, files } = await getCollectionBackupFiles()

  const zipBuffer = createZipBuffer(files.length ? files : [{ name: 'manifest.json', content: JSON.stringify(manifest, null, 2) }])
  const checksum = buildChecksum(zipBuffer)
  const backupDirectory = resolveBackupDirectory(settings)
  await fs.mkdir(backupDirectory, { recursive: true })
  const timestamp = startedAt.toISOString().replace(/[:.]/g, '-')
  const fileName = `hrms-backup-${timestamp}-${checksum.slice(0, 8)}.zip`
  const absolutePath = path.join(backupDirectory, fileName)
  await fs.writeFile(absolutePath, zipBuffer)

  const completedAt = new Date()
  const fileUrl = `local://backups/${fileName}`
  const details = normalizeString(
    payload.details,
    `Zip backup created with ${manifest.totalCollections || 0} collections and ${manifest.totalDocuments || 0} documents.`
  )

  const job = await BackupJob.create({
    type,
    mode,
    scope: 'full_platform',
    modules: ['database'],
    target,
    storageProvider: 'local',
    fileUrl,
    fileSize: zipBuffer.length,
    checksum,
    encrypted: false,
    status: 'success',
    manifest: {
      ...manifest,
      zipFile: fileName,
      backupDirectory: settings.backupDirectory
    },
    details,
    createdBy: actor.userId || null,
    createdByName: actorName(actor),
    startedAt,
    completedAt,
    dateTime: completedAt
  })

  await createAuditLog({
    actor,
    requestMeta,
    category: 'Backup Logs',
    module: 'Backup',
    action: 'ZIP_BACKUP_CREATED',
    description: `Zip backup created at ${fileUrl}.`,
    targetType: 'backup_job',
    targetId: toId(job._id),
    after: { type, target, checksum, fileUrl, fileSize: zipBuffer.length },
    severity: 'medium'
  })

  return {
    data: toBackupPayload(job),
    message: 'Zip backup created successfully'
  }
}

export const listBackupLogs = async (query = {}) => {
  const limit = Math.min(Math.max(Number(query.limit) || 100, 1), 500)
  const page = Math.max(Number(query.page) || 1, 1)
  const type = String(query.type || 'all').trim()
  const filter = { type: ZIP_BACKUP_TYPE }
  if (type && type !== 'all') filter.type = ZIP_BACKUP_TYPE

  const [items, total] = await Promise.all([
    BackupJob.find(filter).sort({ dateTime: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    BackupJob.countDocuments(filter)
  ])

  return {
    items: items.map(toBackupPayload),
    page,
    limit,
    total,
    totalPages: Math.max(Math.ceil(total / limit), 1)
  }
}

export const getBackupDownloadFile = async (jobId = '', actor = {}, requestMeta = {}) => {
  const job = await BackupJob.findById(jobId).lean()
  if (!job || job.type !== ZIP_BACKUP_TYPE) {
    throw createHttpError(404, 'Backup job not found')
  }
  if (job.status !== 'success') {
    throw createHttpError(409, 'Backup file is only available after a successful backup')
  }

  const fileName = getZipFileNameFromJob(job)
  const backupDirectory = path.resolve(
    process.cwd(),
    normalizeBackupDirectory(job.manifest?.backupDirectory || DEFAULT_BACKUP_SETTINGS.backupDirectory)
  )
  const absolutePath = path.resolve(backupDirectory, fileName)
  const allowedPrefix = `${backupDirectory}${path.sep}`

  if (!absolutePath.startsWith(allowedPrefix)) {
    throw createHttpError(400, 'Invalid backup file path')
  }

  let fileStats
  try {
    fileStats = await fs.stat(absolutePath)
  } catch (_error) {
    throw createHttpError(404, 'Backup ZIP file was not found on the server')
  }

  if (!fileStats.isFile()) {
    throw createHttpError(404, 'Backup ZIP file was not found on the server')
  }

  await createAuditLog({
    actor,
    requestMeta,
    category: 'Backup Logs',
    module: 'Backup',
    action: 'ZIP_BACKUP_DOWNLOADED',
    description: `Zip backup downloaded: ${fileName}.`,
    targetType: 'backup_job',
    targetId: toId(job._id),
    after: { fileName, fileSize: fileStats.size, checksum: job.checksum },
    severity: 'medium'
  })

  return {
    absolutePath,
    fileName,
    fileSize: fileStats.size,
    checksum: job.checksum
  }
}

export const getBackupOverview = async () => {
  const [settings, latestBackup, backupCount] = await Promise.all([
    getBackupSettings(),
    BackupJob.findOne({ type: ZIP_BACKUP_TYPE }).sort({ dateTime: -1 }).lean(),
    BackupJob.countDocuments({ type: ZIP_BACKUP_TYPE })
  ])

  return {
    data: {
      settings: settings.data.value,
      latestBackup: latestBackup ? toBackupPayload(latestBackup) : null,
      backupCount,
      backupTypes: BACKUP_TYPES,
      allTypes: BACKUP_TYPES
    }
  }
}
