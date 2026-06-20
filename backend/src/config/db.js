import mongoose from 'mongoose'

const isSrvLookupError = (error) => {
  const code = String(error?.code || '')
  const message = String(error?.message || '')
  return code === 'ECONNREFUSED' && message.includes('querySrv')
}

const connectWithUri = async (uri) => {
  if (!uri) return null
  if (mongoose.connection.readyState === 1) return mongoose.connection
  await mongoose.connect(uri)
  return mongoose.connection
}

export const connectMongo = async () => {
  const primaryUri = process.env.MONGO_URI
  const fallbackUri = process.env.MONGO_URI_FALLBACK

  if (!primaryUri) {
    throw new Error('MONGO_URI is required')
  }

  try {
    return await connectWithUri(primaryUri)
  } catch (error) {
    if (isSrvLookupError(error) && fallbackUri) {
      console.warn('SRV lookup failed for MONGO_URI, trying MONGO_URI_FALLBACK...')
      return connectWithUri(fallbackUri)
    }

    if (isSrvLookupError(error)) {
      throw new Error(
        'Atlas SRV lookup failed. Use the non-SRV connection string from Atlas (mongodb://...) or set MONGO_URI_FALLBACK.'
      )
    }

    throw error
  }
}
