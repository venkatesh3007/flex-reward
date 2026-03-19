const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const Joi = require('joi');
const RewardEngine = require('./core/RewardEngine');

/**
 * FlexReward API Server
 * 
 * REST API for the FlexReward calculation engine
 */

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize reward engine
const rewardEngine = new RewardEngine({
  enableDebug: process.env.NODE_ENV !== 'production',
  timezone: process.env.TZ || 'UTC'
});

// Middleware
app.use(helmet());
app.use(cors());
app.use(compression());
app.use(express.json({ limit: '1mb' }));

// Request logging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
  next();
});

// Validation schemas
const schemas = {
  calculateReward: Joi.object({
    userId: Joi.string().required().min(1).max(100),
    action: Joi.object({
      action: Joi.string().required().valid(
        'purchase', 'login', 'review', 'share', 'referral', 'milestone', 'custom'
      ),
      value: Joi.number().min(0).default(1),
      metadata: Joi.object().default({})
    }).required(),
    context: Joi.object().default({})
  }),

  getUserStats: Joi.object({
    userId: Joi.string().required().min(1).max(100)
  }),

  getHistory: Joi.object({
    userId: Joi.string().optional().min(1).max(100),
    limit: Joi.number().integer().min(1).max(1000).default(50)
  })
};

// Routes

/**
 * POST /api/calculate
 * Calculate rewards for a user action
 */
app.post('/api/calculate', async (req, res) => {
  try {
    const { error, value } = schemas.calculateReward.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.details[0].message
      });
    }

    const { userId, action, context } = value;

    const calculation = await rewardEngine.calculateReward(userId, action, context);

    res.json({
      success: true,
      data: {
        calculationId: calculation.calculationId,
        userId: calculation.userId,
        timestamp: calculation.timestamp,
        action: calculation.action,
        reward: {
          totalPoints: calculation.finalReward.totalPoints,
          breakdown: calculation.finalReward.breakdown,
          bonuses: calculation.bonuses,
          modifiers: calculation.modifiers
        },
        cappedBy: calculation.finalReward.cappedBy,
        pointsCapped: calculation.finalReward.pointsCapped
      }
    });

  } catch (error) {
    console.error('Error calculating reward:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: process.env.NODE_ENV === 'production' ? 'Calculation failed' : error.message
    });
  }
});

/**
 * GET /api/user/:userId/stats
 * Get user statistics and current state
 */
app.get('/api/user/:userId/stats', async (req, res) => {
  try {
    const { error, value } = schemas.getUserStats.validate({ userId: req.params.userId });
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.details[0].message
      });
    }

    const userStats = await rewardEngine.getUserStatistics(value.userId);

    res.json({
      success: true,
      data: userStats
    });

  } catch (error) {
    console.error('Error getting user stats:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: process.env.NODE_ENV === 'production' ? 'Failed to get stats' : error.message
    });
  }
});

/**
 * GET /api/user/:userId/history
 * Get user's reward calculation history
 */
app.get('/api/user/:userId/history', async (req, res) => {
  try {
    const { error, value } = schemas.getHistory.validate({
      userId: req.params.userId,
      limit: parseInt(req.query.limit) || 50
    });
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.details[0].message
      });
    }

    const history = rewardEngine.getCalculationHistory(value.userId, value.limit);

    res.json({
      success: true,
      data: {
        userId: value.userId,
        totalCalculations: history.length,
        calculations: history.map(calc => ({
          calculationId: calc.calculationId,
          timestamp: calc.timestamp,
          action: calc.action,
          totalPoints: calc.finalReward.totalPoints,
          breakdown: calc.finalReward.breakdown
        }))
      }
    });

  } catch (error) {
    console.error('Error getting history:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: process.env.NODE_ENV === 'production' ? 'Failed to get history' : error.message
    });
  }
});

/**
 * GET /api/history
 * Get global reward calculation history
 */
app.get('/api/history', async (req, res) => {
  try {
    const { error, value } = schemas.getHistory.validate({
      limit: parseInt(req.query.limit) || 50
    });
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.details[0].message
      });
    }

    const history = rewardEngine.getCalculationHistory(null, value.limit);

    res.json({
      success: true,
      data: {
        totalCalculations: history.length,
        calculations: history.map(calc => ({
          calculationId: calc.calculationId,
          userId: calc.userId,
          timestamp: calc.timestamp,
          action: calc.action,
          totalPoints: calc.finalReward.totalPoints
        }))
      }
    });

  } catch (error) {
    console.error('Error getting global history:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error',
      message: process.env.NODE_ENV === 'production' ? 'Failed to get history' : error.message
    });
  }
});

/**
 * GET /api/stats
 * Get engine statistics
 */
app.get('/api/stats', (req, res) => {
  try {
    const stats = rewardEngine.getEngineStats();
    res.json({
      success: true,
      data: stats
    });
  } catch (error) {
    console.error('Error getting engine stats:', error);
    res.status(500).json({
      success: false,
      error: 'Internal server error'
    });
  }
});

/**
 * POST /api/simulate
 * Simulate multiple reward calculations for testing
 */
app.post('/api/simulate', async (req, res) => {
  try {
    const { userId, actions = [], days = 7 } = req.body;

    if (!userId) {
      return res.status(400).json({
        success: false,
        error: 'userId is required'
      });
    }

    const defaultActions = [
      { action: 'login', value: 1 },
      { action: 'purchase', value: 25.99 },
      { action: 'review', value: 1 },
      { action: 'share', value: 1 }
    ];

    const simulationActions = actions.length > 0 ? actions : defaultActions;
    const results = [];

    // Simulate actions over multiple days
    for (let day = 0; day < days; day++) {
      for (const actionData of simulationActions) {
        try {
          const calculation = await rewardEngine.calculateReward(
            userId, 
            actionData,
            { simulationDay: day }
          );
          results.push({
            day,
            action: actionData,
            totalPoints: calculation.finalReward.totalPoints,
            breakdown: calculation.finalReward.breakdown
          });
        } catch (error) {
          console.error(`Simulation error on day ${day}:`, error);
        }
      }
    }

    const userStats = await rewardEngine.getUserStatistics(userId);

    res.json({
      success: true,
      data: {
        userId,
        simulationDays: days,
        totalSimulatedActions: results.length,
        totalPointsEarned: results.reduce((sum, r) => sum + r.totalPoints, 0),
        finalUserStats: {
          totalPoints: userStats.totalPoints,
          currentStreak: userStats.currentStreak,
          tier: userStats.tier
        },
        actionResults: results
      }
    });

  } catch (error) {
    console.error('Error in simulation:', error);
    res.status(500).json({
      success: false,
      error: 'Simulation failed',
      message: error.message
    });
  }
});

/**
 * GET /api/health
 * Health check endpoint
 */
app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: '1.0.0'
  });
});

/**
 * GET /
 * API documentation
 */
app.get('/', (req, res) => {
  res.json({
    name: 'FlexReward API',
    version: '1.0.0',
    description: 'Universal reward calculation engine for loyalty platforms',
    endpoints: {
      'POST /api/calculate': 'Calculate rewards for a user action',
      'GET /api/user/:userId/stats': 'Get user statistics',
      'GET /api/user/:userId/history': 'Get user reward history',
      'GET /api/history': 'Get global reward history',
      'GET /api/stats': 'Get engine statistics',
      'POST /api/simulate': 'Simulate reward calculations',
      'GET /api/health': 'Health check'
    },
    documentation: 'See README.md for full API documentation'
  });
});

// Error handling
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Not found',
    message: 'Endpoint not found'
  });
});

app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'production' ? 'Something went wrong' : error.message
  });
});

// Start server
const server = app.listen(PORT, () => {
  console.log(`🚀 FlexReward API Server running on port ${PORT}`);
  console.log(`📊 API documentation: http://localhost:${PORT}/`);
  console.log(`❤️  Health check: http://localhost:${PORT}/api/health`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, shutting down gracefully');
  server.close(() => {
    console.log('FlexReward server closed');
    process.exit(0);
  });
});

module.exports = { app, rewardEngine };