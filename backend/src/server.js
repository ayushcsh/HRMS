import dotenv from 'dotenv'
import { initializeApp } from './app.js'

dotenv.config()

const port = Number(process.env.PORT || 5001)

const start = async () => {
  const app = await initializeApp()
  app.listen(port, () => {
    // Keep startup output simple for local dev.
    console.log(`HRMS backend running on http://localhost:${port}`)
  })
}

start().catch((error) => {
  console.error('Failed to start HRMS backend')
  console.error(error)
  process.exit(1)
})
