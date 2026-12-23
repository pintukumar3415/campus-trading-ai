import { Router } from 'express';
import Portfolio from '../models/Portfolio.js';
import Stock from '../models/Stock.js';
import { authRequired } from '../middleware/authMiddleware.js';
import { summarizePortfolio, makeLimiter } from '../services/portfolioInsights.js';
import { explain } from '../services/learningAssistant.js';

const router = Router();
const allowAI = makeLimiter();
router.use(authRequired);

async function getSnapshot(id) {
  const portfolio = await Portfolio.findOne({ user: id }).select('holdings').lean();
  if (!portfolio) return null;
  const holdings = portfolio.holdings || [];
  const quotes = await Stock.find({ symbol: { $in: holdings.map(h => h.symbol) }, isActive: true })
    .select('symbol price lastUpdated').lean();
  return summarizePortfolio(holdings, quotes);
}

router.get('/portfolio', async (req, res) => {
  try {
    const snapshot = await getSnapshot(req.userId);
    if (!snapshot) return res.status(404).json({ message: 'Portfolio not found' });
    res.json({ snapshot, aiEnabled: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_MODEL) });
  } catch {
    res.status(500).json({ message: 'Unable to load portfolio insights' });
  }
});

router.post('/explain', async (req, res) => {
  const { question, mode, consent } = req.body || {};
  if (consent !== true || !['portfolio', 'headline', 'concept'].includes(mode) ||
      typeof question !== 'string' || !question.trim() || question.length > 600) {
    return res.status(400).json({ message: 'Select a mode, consent and enter 1–600 characters.' });
  }
  if (!process.env.GEMINI_API_KEY || !process.env.GEMINI_MODEL) {
    return res.status(503).json({ message: 'AI tutor is not configured. Portfolio analytics remain available.' });
  }
  if (!allowAI(req.userId)) return res.status(429).json({ message: 'AI request limit reached. Try again in a minute.' });
  try {
    const snapshot = mode === 'portfolio' ? await getSnapshot(req.userId) : null;
    if (mode === 'portfolio' && !snapshot) return res.status(404).json({ message: 'Portfolio not found' });
    const answer = await explain({ question: question.trim(), snapshot, mode });
    res.json({ answer });
  } catch {
    res.status(503).json({ message: 'AI tutor temporarily unavailable. Try again later.' });
  }
});

export default router;
