/**
 * Simple FlexReward Demo - No External Dependencies
 * 
 * Demonstrates core reward calculation logic without external packages
 */

// Simplified reward engine for demo
class SimpleRewardEngine {
  constructor() {
    this.userStats = new Map();
    this.rewardHistory = [];
  }

  // Generate simple UUID
  generateId() {
    return Math.random().toString(36).substr(2, 9);
  }

  // Get current timestamp
  now() {
    return new Date();
  }

  // Calculate base reward
  calculateBaseReward(action) {
    const rules = {
      'purchase': (value) => Math.floor((value || 0) * 0.1), // 10% of purchase
      'login': () => 10,
      'review': () => 25,
      'share': () => 15,
      'referral': () => 100
    };

    return rules[action.action]?.(action.value) || 0;
  }

  // Calculate streak multiplier
  calculateStreakMultiplier(streak) {
    if (streak === 0) return 1.0;
    return 1.0 + Math.log10(streak + 1) * 1.5;
  }

  // Get tier multiplier
  getTierMultiplier(totalPoints) {
    if (totalPoints >= 50000) return 2.5; // Diamond
    if (totalPoints >= 20000) return 2.0; // Platinum
    if (totalPoints >= 10000) return 1.5; // Gold
    if (totalPoints >= 5000) return 1.25; // Silver
    return 1.0; // Bronze
  }

  // Get user tier name
  getTierName(totalPoints) {
    if (totalPoints >= 50000) return 'Diamond';
    if (totalPoints >= 20000) return 'Platinum';
    if (totalPoints >= 10000) return 'Gold';
    if (totalPoints >= 5000) return 'Silver';
    return 'Bronze';
  }

  // Calculate reward
  calculateReward(userId, action) {
    const calculationId = this.generateId();
    const timestamp = this.now();

    // Get or create user stats
    if (!this.userStats.has(userId)) {
      this.userStats.set(userId, {
        totalPoints: 0,
        currentStreak: 0,
        totalPurchases: 0,
        achievements: []
      });
    }

    const userStats = this.userStats.get(userId);

    // Calculate base points
    const basePoints = this.calculateBaseReward(action);

    // Calculate modifiers
    const streakMultiplier = this.calculateStreakMultiplier(userStats.currentStreak);
    const tierMultiplier = this.getTierMultiplier(userStats.totalPoints);

    // Calculate bonuses
    let bonuses = [];
    
    // First time bonus
    const firstTimeKey = `first_${action.action}`;
    if (!userStats.achievements.includes(firstTimeKey)) {
      bonuses.push({ type: 'first_time', points: 50, reason: `First ${action.action}` });
      userStats.achievements.push(firstTimeKey);
    }

    // Milestone bonus for purchases
    if (action.action === 'purchase') {
      userStats.totalPurchases++;
      if (userStats.totalPurchases % 10 === 0) {
        bonuses.push({ 
          type: 'milestone', 
          points: 200, 
          reason: `${userStats.totalPurchases}th purchase milestone` 
        });
      }
    }

    // Update streak for login
    if (action.action === 'login') {
      userStats.currentStreak++;
      if (userStats.currentStreak % 7 === 0) {
        bonuses.push({ 
          type: 'streak', 
          points: 100, 
          reason: `${userStats.currentStreak} day streak` 
        });
      }
    }

    // Calculate final points
    const multipliedPoints = Math.floor(basePoints * streakMultiplier * tierMultiplier);
    const bonusPoints = bonuses.reduce((sum, bonus) => sum + bonus.points, 0);
    const totalPoints = multipliedPoints + bonusPoints;

    // Update user stats
    userStats.totalPoints += totalPoints;

    // Create calculation record
    const calculation = {
      calculationId,
      userId,
      timestamp,
      action,
      result: {
        basePoints,
        multipliedPoints,
        bonusPoints,
        totalPoints,
        modifiers: {
          streak: streakMultiplier,
          tier: tierMultiplier,
          total: streakMultiplier * tierMultiplier
        },
        bonuses
      },
      userStats: { ...userStats }
    };

    this.rewardHistory.push(calculation);
    return calculation;
  }

  // Get user stats
  getUserStats(userId) {
    const stats = this.userStats.get(userId) || { totalPoints: 0, currentStreak: 0 };
    return {
      ...stats,
      tier: this.getTierName(stats.totalPoints)
    };
  }
}

// Run the demo
function runSimpleDemo() {
  console.log('🎮 FlexReward Simple Demo\n');
  console.log('========================\n');

  const engine = new SimpleRewardEngine();

  // Demo scenarios
  const scenarios = [
    {
      name: 'New Customer Journey',
      user: 'alice',
      actions: [
        { action: 'login', value: 1 },
        { action: 'purchase', value: 99.99 },
        { action: 'review', value: 1 }
      ]
    },
    {
      name: 'Streak Builder',
      user: 'bob',
      actions: Array(10).fill({ action: 'login', value: 1 })
    },
    {
      name: 'Big Spender',
      user: 'charlie',
      actions: [
        { action: 'purchase', value: 50 },
        { action: 'purchase', value: 75 },
        { action: 'purchase', value: 100 },
        { action: 'purchase', value: 125 },
        { action: 'purchase', value: 150 },
        { action: 'purchase', value: 200 },
        { action: 'purchase', value: 250 },
        { action: 'purchase', value: 300 },
        { action: 'purchase', value: 400 },
        { action: 'purchase', value: 500 }
      ]
    }
  ];

  // Run scenarios
  for (const scenario of scenarios) {
    console.log(`📊 ${scenario.name} (${scenario.user}):`);
    
    let totalEarned = 0;
    
    for (let i = 0; i < scenario.actions.length; i++) {
      const action = scenario.actions[i];
      const result = engine.calculateReward(scenario.user, action);
      totalEarned += result.result.totalPoints;
      
      // Show first few and milestone actions
      if (i < 3 || i % 5 === 0 || i === scenario.actions.length - 1) {
        console.log(`  Action ${i + 1}: ${action.action} (${action.value}) → +${result.result.totalPoints} points`);
        
        if (result.result.bonuses.length > 0) {
          result.result.bonuses.forEach(bonus => {
            console.log(`    🎁 ${bonus.reason}: +${bonus.points} points`);
          });
        }
      }
    }
    
    const finalStats = engine.getUserStats(scenario.user);
    console.log(`  📈 Final: ${finalStats.totalPoints} total points, ${finalStats.tier} tier`);
    console.log(`  🔥 Current streak: ${finalStats.currentStreak} days\n`);
  }

  // Show engine statistics
  console.log('🔧 Engine Statistics:');
  console.log(`  Total users: ${engine.userStats.size}`);
  console.log(`  Total calculations: ${engine.rewardHistory.length}`);
  console.log(`  Average points per calculation: ${Math.round(
    engine.rewardHistory.reduce((sum, calc) => sum + calc.result.totalPoints, 0) / 
    engine.rewardHistory.length
  )}\n`);

  // Show tier system
  console.log('🏆 Tier System:');
  console.log('  Bronze: 0+ points (1.0x multiplier)');
  console.log('  Silver: 5,000+ points (1.25x multiplier)');
  console.log('  Gold: 10,000+ points (1.5x multiplier)');
  console.log('  Platinum: 20,000+ points (2.0x multiplier)');
  console.log('  Diamond: 50,000+ points (2.5x multiplier)\n');

  // Show recent calculations
  console.log('📜 Recent Calculations (Last 5):');
  const recent = engine.rewardHistory.slice(-5);
  recent.forEach((calc, index) => {
    console.log(`  ${index + 1}. ${calc.userId}: ${calc.action.action} → ${calc.result.totalPoints} points`);
  });

  console.log('\n✅ Demo completed successfully!');
  console.log('\nKey Features Demonstrated:');
  console.log('  • Base reward calculation for different action types');
  console.log('  • Streak multipliers with logarithmic growth');
  console.log('  • Tier-based multipliers with automatic progression');
  console.log('  • First-time and milestone bonuses');
  console.log('  • User statistics tracking');
  console.log('  • Calculation history and audit trail');
}

// Run demo if called directly
if (require.main === module) {
  runSimpleDemo();
}

module.exports = { SimpleRewardEngine, runSimpleDemo };