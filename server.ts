import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  analyzeFishImageWithGemini,
  generateExecutiveReportSummary,
  getActiveGeminiModel,
} from './server/services/geminiVision.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  // Strict JSON body limit to accommodate high-res base64 photos/frames while preventing DoS
  app.use(express.json({ limit: '16mb' }));

  // Health & architecture capability endpoint (never exposes secrets)
  app.get('/api/system/status', (_req, res) => {
    const hasGeminiKey = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    const hasCustomDetector = Boolean(process.env.DETECTOR_API_URL?.trim());
    res.json({
      service: 'Fish Disease Detection API',
      visionEngine: {
        geminiConfigured: hasGeminiKey,
        geminiModel: getActiveGeminiModel(),
        customYoloAttached: hasCustomDetector,
        trackerAlgorithm: 'ByteTrack-Esintili IoU + Merkez Takipçisi',
        veterinaryCertification: false,
      },
    });
  });

  // Photo, video frame, and live camera frame vision analysis endpoint
  app.post('/api/analyze/image', async (req, res) => {
    try {
      const { imageBase64, mimeType, knownSpecies, mode, language } = req.body ?? {};
      const validLanguage: 'tr' | 'en' = language === 'en' ? 'en' : 'tr';

      if (typeof imageBase64 !== 'string' || typeof mimeType !== 'string') {
        res.status(400).json({
          error:
            validLanguage === 'en'
              ? 'Invalid request: imageBase64 and mimeType are required.'
              : 'Geçersiz istek: imageBase64 ve mimeType zorunludur.',
        });
        return;
      }

      const validMode =
        mode === 'video_frame' || mode === 'live_camera' ? mode : 'photo';

      const defaultSpecies =
        validLanguage === 'en'
          ? [
              'Common Carp',
              'Rainbow Trout',
              'European Sea Bass',
              'Gilthead Seabream',
              'Atlantic Salmon',
              'Nile Tilapia',
              'Goldfish',
              'Koi Carp',
              'Betta',
              'Guppy',
              'European Anchovy',
              'European Sardine',
            ]
          : [
              'Sazan',
              'Alabalık',
              'Levrek',
              'Çipura',
              'Somon',
              'Tilapia',
              'Japon Balığı',
              'Koi',
              'Beta',
              'Guppy',
              'Hamsi',
              'Sardalya',
            ];

      const safeSpecies = Array.isArray(knownSpecies)
        ? knownSpecies
            .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
            .map((s) => s.trim().slice(0, 80))
            .slice(0, 50)
        : defaultSpecies;

      const result = await analyzeFishImageWithGemini({
        imageBase64,
        mimeType,
        knownSpecies: safeSpecies,
        mode: validMode,
        language: validLanguage,
      });

      res.json(result);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Görüntü analizi sırasında beklenmeyen bir sunucu hatası oluştu.';
      console.error('[/api/analyze/image] Error:', message);
      const status =
        message.includes('Desteklenmeyen') ||
        message.includes('boyutu') ||
        message.includes('Unsupported') ||
        message.includes('size')
          ? 400
          : 500;
      res.status(status).json({ error: message });
    }
  });

  // Executive report AI narrative summary endpoint
  app.post('/api/report/summary', async (req, res) => {
    try {
      const body = req.body ?? {};
      const validLanguage: 'tr' | 'en' = body.language === 'en' ? 'en' : 'tr';
      const periodLabel = String(
        body.periodLabel ?? (validLanguage === 'en' ? 'Selected Period' : 'Seçili Dönem')
      ).slice(0, 120);
      const totalSessions = Math.max(0, Number(body.totalSessions) || 0);
      const totalUniqueFish = Math.max(0, Number(body.totalUniqueFish) || 0);
      const healthyFish = Math.max(0, Number(body.healthyFish) || 0);
      const suspectedFish = Math.max(0, Number(body.suspectedFish) || 0);
      const includesDemo = Boolean(body.includesDemo);

      const topSpecies = Array.isArray(body.topSpecies)
        ? body.topSpecies.slice(0, 15).map((item: Record<string, unknown>) => ({
            species: String(item?.species ?? (validLanguage === 'en' ? 'Unknown' : 'Bilinmiyor')).slice(0, 80),
            count: Math.max(0, Number(item?.count) || 0),
          }))
        : [];

      const topDiseases = Array.isArray(body.topDiseases)
        ? body.topDiseases.slice(0, 15).map((item: Record<string, unknown>) => ({
            disease: String(item?.disease ?? (validLanguage === 'en' ? 'Uncertain' : 'Belirsiz')).slice(0, 120),
            count: Math.max(0, Number(item?.count) || 0),
            maxRisk: String(item?.maxRisk ?? 'Orta').slice(0, 30),
          }))
        : [];

      const summary = await generateExecutiveReportSummary({
        periodLabel,
        totalSessions,
        totalUniqueFish,
        healthyFish,
        suspectedFish,
        topSpecies,
        topDiseases,
        includesDemo,
        language: validLanguage,
      });

      res.json({ summary });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Rapor özeti üretilemedi.';
      console.error('[/api/report/summary] Error:', message);
      res.status(500).json({ error: message });
    }
  });

  // Mount Vite middleware in development or serve built dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Fish Disease Detection server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Fish Disease Detection server:', err);
  process.exit(1);
});
