const { v4: uuidv4 } = require('uuid');
const moment = require('moment');
const _ = require('lodash');

/**
 * FlexReward - Universal Reward Calculation Engine
 * 
 * Handles complex reward logic including:
 * - Base points, multipliers, bonuses, penalties
 * - Streak calculations with multipliers
 * - Tier-based rewards
 * - Time-sensitive bonuses
 * - Daily/monthly caps
 * - Point expiration
 */
class RewardEngine {
  constructor(config = {}) {
    this.config = {
      timezone: 'UTC',
      defaultPointExpiry: 365, // days
      maxStreakMultiplier: 10.0,
      enableDebug: false,
      ...config
    };
    
    this.rules = new Map();
    this.userStats = new Map(); // In-memory store for demo
    this.rewardHistory = new Map();
  }

  /**
   * Register a reward rule
   */
  addRule(ruleName, ruleFunction) {
    this.rules.set(ruleName, ruleFunction);
    this.log(`Added rule: ${ruleName}`);
  }

  /**
   * Calculate rewards for a user action
   */
  async calculateReward(userId, actionData, context = {}) {
    const calculationId = uuidv4();
    const timestamp = moment().utc();
    
    this.log(`Starting reward calculation ${calculationId} for user ${userId}`);
    
    try {
      // Get user stats
      const userStats = await this.getUserStats(userId);
      
      // Create calculation context
      const calculationContext = {
        calculationId,
        userId,
        timestamp,
        userStats,
        action: actionData,
        ...context
      };

      // Calculate base reward
      const baseReward = this.calculateBaseReward(actionData, calculationContext);
      
      // Apply modifiers
      const modifiers = await this.calculateModifiers(calculationContext);
      
      // Apply bonuses
      const bonuses = await this.calculateBonuses(calculationContext);
      
      // Calculate final reward
      const finalReward = this.applyRewardCalculation(baseReward, modifiers, bonuses, calculationContext);
      
      // Apply caps and limits
      const cappedReward = await this.applyCapsAndLimits(finalReward, calculationContext);
      
      // Update user stats
      await this.updateUserStats(userId, cappedReward, calculationContext);
      
      // Store calculation history
      const calculation = {
        calculationId,
        userId,
        timestamp: timestamp.toISOString(),
        action: actionData,
        baseReward,
        modifiers,
        bonuses,
        finalReward: cappedReward,
        context: calculationContext
      };
      
      this.rewardHistory.set(calculationId, calculation);
      
      this.log(`Completed reward calculation ${calculationId}: ${cappedReward.totalPoints} points`);
      
      return calculation;
      
    } catch (error) {
      this.log(`Error in reward calculation ${calculationId}: ${error.message}`, 'error');
      throw error;
    }
  }

  /**
   * Calculate base reward points for an action
   */
  calculateBaseReward(actionData, context) {
    const { action, value = 1, metadata = {} } = actionData;
    
    const baseRules = {
      'purchase': (data) => ({
        points: Math.floor((data.value || 0) * 0.1), // 10% of purchase value
        type: 'purchase',
        source: 'transaction'
      }),
      
      'login': (data) => ({
        points: 10,
        type: 'engagement',
        source: 'daily_login'
      }),
      
      'review': (data) => ({
        points: 25,
        type: 'content',
        source: 'product_review'
      }),
      
      'share': (data) => ({
        points: 15,
        type: 'social',
        source: 'social_share'
      }),
      
      'referral': (data) => ({
        points: 100,
        type: 'acquisition',
        source: 'friend_referral'
      }),
      
      'milestone': (data) => ({
        points: data.value || 50,
        type: 'achievement',
        source: 'milestone_reached'
      }),

      'custom': (data) => ({
        points: data.value || 0,
        type: 'custom',
        source: data.source || 'custom_action'
      })
    };

    const ruleFunction = baseRules[action];
    if (!ruleFunction) {
      throw new Error(`Unknown action type: ${action}`);
    }

    const baseReward = ruleFunction({ value, ...metadata });
    
    this.log(`Base reward for ${action}: ${baseReward.points} points`);
    
    return baseReward;
  }

  /**
   * Calculate modifiers (streaks, tiers, time-based)
   */
  async calculateModifiers(context) {
    const { userStats, action, timestamp } = context;
    const modifiers = {
      streak: 1.0,
      tier: 1.0,
      timeBonus: 1.0,
      special: 1.0,
      total: 1.0
    };

    // Streak multiplier
    if (action.action === 'login' || action.action === 'purchase') {
      const streakMultiplier = this.calculateStreakMultiplier(userStats.currentStreak || 0);
      modifiers.streak = streakMultiplier;
    }

    // Tier multiplier
    if (userStats.tier) {
      modifiers.tier = this.getTierMultiplier(userStats.tier);
    }

    // Time-based bonuses (e.g., happy hour)
    const hour = timestamp.hour();
    if (hour >= 18 && hour <= 20) { // 6-8 PM happy hour
      modifiers.timeBonus = 1.5;
    }

    // Weekend bonus
    if (timestamp.day() === 0 || timestamp.day() === 6) { // Sunday or Saturday
      modifiers.special = 1.2;
    }

    // Calculate total multiplier
    modifiers.total = modifiers.streak * modifiers.tier * modifiers.timeBonus * modifiers.special;

    this.log(`Applied modifiers: streak=${modifiers.streak}, tier=${modifiers.tier}, time=${modifiers.timeBonus}, special=${modifiers.special}, total=${modifiers.total}`);

    return modifiers;
  }

  /**
   * Calculate bonus points (milestones, first-time, etc.)
   */
  async calculateBonuses(context) {
    const { userStats, action } = context;
    const bonuses = [];

    // First-time action bonus
    const actionKey = `first_${action.action}`;
    if (!userStats.achievements?.includes(actionKey)) {
      bonuses.push({
        type: 'first_time',
        points: 50,
        reason: `First time ${action.action}`,
        achievement: actionKey
      });
    }

    // Milestone bonuses
    if (action.action === 'purchase') {
      const totalPurchases = (userStats.totalPurchases || 0) + 1;
      if (totalPurchases % 10 === 0) { // Every 10th purchase
        bonuses.push({
          type: 'milestone',
          points: 200,
          reason: `${totalPurchases}th purchase milestone`,
          achievement: `purchase_milestone_${totalPurchases}`
        });
      }
    }

    // Weekly login bonus
    if (action.action === 'login') {
      const currentStreak = userStats.currentStreak || 0;
      if (currentStreak > 0 && currentStreak % 7 === 0) {
        bonuses.push({
          type: 'streak_milestone',
          points: 100,
          reason: `${currentStreak} day login streak`,
          achievement: `login_streak_${currentStreak}`
        });
      }
    }

    const totalBonusPoints = bonuses.reduce((sum, bonus) => sum + bonus.points, 0);
    this.log(`Applied bonuses: ${bonuses.length} bonuses, ${totalBonusPoints} points`);

    return bonuses;
  }

  /**
   * Apply final reward calculation
   */
  applyRewardCalculation(baseReward, modifiers, bonuses, context) {
    const basePoints = baseReward.points;
    const multipliedPoints = Math.floor(basePoints * modifiers.total);
    const bonusPoints = bonuses.reduce((sum, bonus) => sum + bonus.points, 0);
    const totalPoints = multipliedPoints + bonusPoints;

    return {
      totalPoints,
      breakdown: {
        basePoints,
        multipliedPoints,
        bonusPoints,
        modifiers: modifiers.total
      },
      baseReward,
      modifiers,
      bonuses,
      metadata: {
        calculatedAt: context.timestamp.toISOString(),
        engine: 'FlexReward v1.0'
      }
    };
  }

  /**
   * Apply daily/monthly caps and limits
   */
  async applyCapsAndLimits(reward, context) {
    const { userId, timestamp } = context;
    const today = timestamp.format('YYYY-MM-DD');
    const thisMonth = timestamp.format('YYYY-MM');

    const userStats = this.userStats.get(userId) || {};
    const dailyStats = userStats.dailyStats || {};
    const monthlyStats = userStats.monthlyStats || {};

    const todayEarned = (dailyStats[today] || {}).pointsEarned || 0;
    const monthEarned = (monthlyStats[thisMonth] || {}).pointsEarned || 0;

    const dailyCap = 1000; // Daily cap
    const monthlyCap = 10000; // Monthly cap

    let cappedPoints = reward.totalPoints;
    const originalPoints = reward.totalPoints;

    // Apply daily cap
    if (todayEarned + cappedPoints > dailyCap) {
      cappedPoints = Math.max(0, dailyCap - todayEarned);
      reward.cappedBy = 'daily_limit';
    }

    // Apply monthly cap
    if (monthEarned + cappedPoints > monthlyCap) {
      cappedPoints = Math.max(0, monthlyCap - monthEarned);
      reward.cappedBy = 'monthly_limit';
    }

    if (cappedPoints !== originalPoints) {
      this.log(`Applied caps: ${originalPoints} -> ${cappedPoints} points (${reward.cappedBy})`);
      reward.totalPoints = cappedPoints;
      reward.pointsCapped = originalPoints - cappedPoints;
    }

    return reward;
  }

  /**
   * Calculate streak multiplier
   */
  calculateStreakMultiplier(streakDays) {
    if (streakDays === 0) return 1.0;
    
    // Logarithmic growth: 1.0 -> 2.0 -> 2.8 -> 3.5 -> ... -> max 10.0
    const multiplier = 1.0 + Math.log10(streakDays + 1) * 1.5;
    return Math.min(multiplier, this.config.maxStreakMultiplier);
  }

  /**
   * Get tier-based multiplier
   */
  getTierMultiplier(tier) {
    const multipliers = {
      'bronze': 1.0,
      'silver': 1.25,
      'gold': 1.5,
      'platinum': 2.0,
      'diamond': 2.5
    };
    return multipliers[tier.toLowerCase()] || 1.0;
  }

  /**
   * Get or create user stats
   */
  async getUserStats(userId) {
    if (!this.userStats.has(userId)) {
      this.userStats.set(userId, {
        userId,
        totalPoints: 0,
        currentStreak: 0,
        longestStreak: 0,
        tier: 'bronze',
        totalPurchases: 0,
        achievements: [],
        dailyStats: {},
        monthlyStats: {},
        createdAt: moment().utc().toISOString()
      });
    }
    return this.userStats.get(userId);
  }

  /**
   * Update user stats after reward calculation
   */
  async updateUserStats(userId, reward, context) {
    const userStats = await this.getUserStats(userId);
    const { timestamp, action } = context;
    const today = timestamp.format('YYYY-MM-DD');
    const thisMonth = timestamp.format('YYYY-MM');

    // Update total points
    userStats.totalPoints += reward.totalPoints;

    // Update daily stats
    if (!userStats.dailyStats[today]) {
      userStats.dailyStats[today] = { pointsEarned: 0, actions: [] };
    }
    userStats.dailyStats[today].pointsEarned += reward.totalPoints;
    userStats.dailyStats[today].actions.push(action.action);

    // Update monthly stats
    if (!userStats.monthlyStats[thisMonth]) {
      userStats.monthlyStats[thisMonth] = { pointsEarned: 0, actions: [] };
    }
    userStats.monthlyStats[thisMonth].pointsEarned += reward.totalPoints;

    // Update streak for login actions
    if (action.action === 'login') {
      userStats.currentStreak = this.calculateNewStreak(userStats, timestamp);
      userStats.longestStreak = Math.max(userStats.longestStreak, userStats.currentStreak);
      userStats.lastLoginDate = today;
    }

    // Update purchase count
    if (action.action === 'purchase') {
      userStats.totalPurchases = (userStats.totalPurchases || 0) + 1;
    }

    // Update tier based on total points
    userStats.tier = this.calculateUserTier(userStats.totalPoints);

    // Add new achievements
    if (reward.bonuses) {
      reward.bonuses.forEach(bonus => {
        if (bonus.achievement && !userStats.achievements.includes(bonus.achievement)) {
          userStats.achievements.push(bonus.achievement);
        }
      });
    }

    userStats.updatedAt = timestamp.toISOString();

    this.log(`Updated stats for user ${userId}: ${userStats.totalPoints} total points, ${userStats.currentStreak} day streak, ${userStats.tier} tier`);
  }

  /**
   * Calculate new streak based on login timing
   */
  calculateNewStreak(userStats, timestamp) {
    const today = timestamp.format('YYYY-MM-DD');
    const yesterday = timestamp.clone().subtract(1, 'day').format('YYYY-MM-DD');
    
    if (!userStats.lastLoginDate) {
      return 1; // First login
    }

    if (userStats.lastLoginDate === today) {
      return userStats.currentStreak; // Already logged in today
    }

    if (userStats.lastLoginDate === yesterday) {
      return (userStats.currentStreak || 0) + 1; // Consecutive day
    }

    return 1; // Streak broken
  }

  /**
   * Calculate user tier based on total points
   */
  calculateUserTier(totalPoints) {
    if (totalPoints >= 50000) return 'diamond';
    if (totalPoints >= 20000) return 'platinum';
    if (totalPoints >= 10000) return 'gold';
    if (totalPoints >= 5000) return 'silver';
    return 'bronze';
  }

  /**
   * Get reward calculation history
   */
  getCalculationHistory(userId = null, limit = 50) {
    const allCalculations = Array.from(this.rewardHistory.values());
    
    let filtered = userId 
      ? allCalculations.filter(calc => calc.userId === userId)
      : allCalculations;
    
    return filtered
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, limit);
  }

  /**
   * Get user statistics
   */
  async getUserStatistics(userId) {
    const userStats = await this.getUserStats(userId);
    const calculations = this.getCalculationHistory(userId);
    
    return {
      ...userStats,
      recentCalculations: calculations.slice(0, 10),
      totalCalculations: calculations.length
    };
  }

  /**
   * Debug logging
   */
  log(message, level = 'info') {
    if (this.config.enableDebug || level === 'error') {
      const timestamp = moment().format('YYYY-MM-DD HH:mm:ss');
      console.log(`[${timestamp}] [FlexReward] [${level.toUpperCase()}] ${message}`);
    }
  }

  /**
   * Get engine statistics
   */
  getEngineStats() {
    return {
      totalUsers: this.userStats.size,
      totalCalculations: this.rewardHistory.size,
      registeredRules: this.rules.size,
      engineVersion: '1.0.0'
    };
  }
}

module.exports = RewardEngine;