import express from 'express'
import path from 'path'
import { fileURLToPath } from 'url'
import * as https from 'https'
import { injectSpeedInsights } from '@vercel/speed-insights'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()

// Enable Vercel Speed Insights for performance monitoring
// This injects the Speed Insights tracking script into responses
injectSpeedInsights()

function setCORS(req: express.Request, res: express.Response) {
  const reqHeaders = req.headers['access-control-request-headers']
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader(
    'Access-Control-Allow-Headers',
    (Array.isArray(reqHeaders) ? reqHeaders.join(',') : reqHeaders) || 'Content-Type, Accept'
  )
}

app.options('/api/facepp/detect', (req, res) => {
  setCORS(req, res)
  res.status(204).end()
})

app.post('/api/facepp/detect', (req, res) => {
  const chunks: Buffer[] = []
  req.on('data', (chunk) => chunks.push(chunk))
  req.on('end', () => {
    const body = Buffer.concat(chunks)
    const contentTypeHeader = req.headers['content-type']
    const contentType =
      (Array.isArray(contentTypeHeader) ? contentTypeHeader[0] : contentTypeHeader) ||
      'application/x-www-form-urlencoded'

    const options: https.RequestOptions = {
      hostname: 'api-cn.faceplusplus.com',
      path: '/facepp/v3/detect',
      method: 'POST',
      headers: {
        'Content-Type': contentType,
        'Content-Length': Buffer.byteLength(body),
      },
    }

    const fReq = https.request(options, (fRes) => {
      const respChunks: Buffer[] = []
      fRes.on('data', (c) => respChunks.push(c))
      fRes.on('end', () => {
        const respBuf = Buffer.concat(respChunks)
        setCORS(req, res)
        res.status(fRes.statusCode || 200)
        res.set('Content-Type', fRes.headers['content-type'] || 'application/json')
        res.end(respBuf)
      })
    })

    fReq.on('error', (err) => {
      setCORS(req, res)
      res.status(502).json({ error: 'proxy_error', message: String(err) })
    })

    fReq.write(body)
    fReq.end()
  })
})

export default app
