#!/usr/bin/env node

const RewardEngine = require('./core/RewardEngine');
const { program } = require('commander');

/**
 * FlexReward CLI
 * 
 * Command-line interface for testing and calculating rewards
 */

// Initialize engine
const engine = new RewardEngine({ enableDebug: true });

program
  .version('1.0.0')
  .description('FlexReward - Universal Reward Calculation Engine CLI');

program
  .command('calculate')
  .description('Calculate rewards for a user action')
  .option('-u, --user <userId>', 'User ID', 'demo-user')
  .option('-a, --action <action>', 'Action type', 'login')
  .option('-v, --value <value>', 'Action value', '1')
  .action(async (options) => {
    try {
      const result = await engine.calculateReward(options.user, {
        action: options.action,
        value: parseFloat(options.value)
      });

      console.log('\n🎯 Reward Calculation Result:');
      console.log(`User: ${result.userId}`);
      console.log(`Action: ${result.action.action} (value: ${result.action.value})`);
      console.log(`Total Points: ${result.finalReward.totalPoints}`);
      console.log(`Base Points: ${result.finalReward.breakdown.basePoints}`);
      console.log(`Multiplier: ${result.finalReward.breakdown.modifiers}x`);
      console.log(`Bonus Points: ${result.finalReward.breakdown.bonusPoints}`);
      
      if (result.bonuses.length > 0) {
        console.log('\n🎁 Bonuses Earned:');
        result.bonuses.forEach(bonus => {
          console.log(`  - ${bonus.reason}: ${bonus.points} points`);
        });
      }

      console.log(`\n📊 Modifiers Applied:`);
      console.log(`  Streak: ${result.modifiers.streak}x`);
      console.log(`  Tier: ${result.modifiers.tier}x`);
      console.log(`  Time Bonus: ${result.modifiers.timeBonus}x`);
      console.log(`  Special: ${result.modifiers.special}x`);

    } catch (error) {
      console.error('❌ Error:', error.message);
    }
  });

program
  .command('stats')
  .description('Show user statistics')
  .option('-u, --user <userId>', 'User ID', 'demo-user')
  .action(async (options) => {
    try {
      const stats = await engine.getUserStatistics(options.user);
      
      console.log('\n📊 User Statistics:');
      console.log(`User ID: ${stats.userId}`);
      console.log(`Total Points: ${stats.totalPoints}`);
      console.log(`Current Streak: ${stats.currentStreak} days`);
      console.log(`Longest Streak: ${stats.longestStreak} days`);
      console.log(`Tier: ${stats.tier}`);
      console.log(`Total Purchases: ${stats.totalPurchases || 0}`);
      console.log(`Achievements: ${stats.achievements.length}`);
      console.log(`Total Calculations: ${stats.totalCalculations}`);

      if (stats.achievements.length > 0) {
        console.log('\n🏆 Achievements:');
        stats.achievements.forEach(achievement => {
          console.log(`  - ${achievement}`);
        });
      }

    } catch (error) {
      console.error('❌ Error:', error.message);
    }
  });

program
  .command('simulate')
  .description('Simulate user activity over multiple days')
  .option('-u, --user <userId>', 'User ID', 'demo-user')
  .option('-d, --days <days>', 'Number of days to simulate', '7')
  .action(async (options) => {
    try {
      const userId = options.user;
      const days = parseInt(options.days);
      
      console.log(`\n🎮 Simulating ${days} days of activity for user: ${userId}\n`);

      const actions = [
        { action: 'login', value: 1 },
        { action: 'purchase', value: 25.99 },
        { action: 'review', value: 1 },
        { action: 'share', value: 1 }
      ];

      let totalPoints = 0;
      const dailyResults = [];

      for (let day = 1; day <= days; day++) {
        console.log(`Day ${day}:`);
        let dayPoints = 0;

        for (const actionData of actions) {
          const result = await engine.calculateReward(userId, actionData);
          const points = result.finalReward.totalPoints;
          dayPoints += points;
          totalPoints += points;

          console.log(`  ${actionData.action}: +${points} points`);
        }

        console.log(`  Daily Total: ${dayPoints} points\n`);
        dailyResults.push({ day, points: dayPoints });
      }

      const finalStats = await engine.getUserStatistics(userId);

      console.log('📈 Simulation Summary:');
      console.log(`Total Points Earned: ${totalPoints}`);
      console.log(`Final User Points: ${finalStats.totalPoints}`);
      console.log(`Final Streak: ${finalStats.currentStreak} days`);
      console.log(`Final Tier: ${finalStats.tier}`);
      console.log(`Achievements Unlocked: ${finalStats.achievements.length}`);

    } catch (error) {
      console.error('❌ Error:', error.message);
    }
  });

program
  .command('history')
  .description('Show calculation history')
  .option('-u, --user <userId>', 'User ID (optional for global history)')
  .option('-l, --limit <limit>', 'Number of records to show', '10')
  .action(async (options) => {
    try {
      const history = engine.getCalculationHistory(options.user, parseInt(options.limit));
      
      console.log(`\n📜 ${options.user ? 'User' : 'Global'} Calculation History:`);
      console.log(`Showing ${history.length} most recent calculations\n`);

      history.forEach((calc, index) => {
        console.log(`${index + 1}. ${calc.timestamp}`);
        console.log(`   User: ${calc.userId}`);
        console.log(`   Action: ${calc.action.action} (${calc.action.value})`);
        console.log(`   Points: ${calc.finalReward.totalPoints}`);
        console.log('');
      });

    } catch (error) {
      console.error('❌ Error:', error.message);
    }
  });

program
  .command('test')
  .description('Run comprehensive test scenarios')
  .action(async () => {
    console.log('🧪 Running FlexReward Test Scenarios\n');

    const testUsers = ['alice', 'bob', 'charlie'];
    const scenarios = [
      { name: 'Daily Login Streak', action: 'login', days: 10 },
      { name: 'Purchase Spree', action: 'purchase', value: 50, count: 5 },
      { name: 'Social Engagement', action: 'share', count: 3 },
      { name: 'Review Writing', action: 'review', count: 2 },
      { name: 'Friend Referral', action: 'referral', count: 1 }
    ];

    for (const user of testUsers) {
      console.log(`👤 Testing user: ${user}`);
      
      for (const scenario of scenarios) {
        console.log(`  📝 ${scenario.name}:`);
        
        const count = scenario.count || scenario.days || 1;
        let totalPoints = 0;

        for (let i = 0; i < count; i++) {
          const result = await engine.calculateReward(user, {
            action: scenario.action,
            value: scenario.value || 1
          });
          totalPoints += result.finalReward.totalPoints;
        }

        console.log(`    Total points earned: ${totalPoints}`);
      }

      const stats = await engine.getUserStatistics(user);
      console.log(`  📊 Final stats: ${stats.totalPoints} points, ${stats.tier} tier\n`);
    }

    const engineStats = engine.getEngineStats();
    console.log('🔧 Engine Statistics:');
    console.log(`Total Users: ${engineStats.totalUsers}`);
    console.log(`Total Calculations: ${engineStats.totalCalculations}`);
    console.log(`Engine Version: ${engineStats.engineVersion}`);
  });

// Parse command line arguments
if (process.argv.length === 2) {
  program.help();
} else {
  program.parse();
}