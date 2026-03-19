const RewardEngine = require('../src/core/RewardEngine');

/**
 * FlexReward Demo
 * 
 * Demonstrates the capabilities of the FlexReward engine with realistic scenarios
 */

async function runDemo() {
  console.log('🎮 FlexReward Engine Demo\n');
  console.log('=========================================');

  // Initialize engine with debug enabled
  const engine = new RewardEngine({ enableDebug: true });

  // Demo users
  const users = [
    { id: 'alice_customer', name: 'Alice (New Customer)' },
    { id: 'bob_loyalist', name: 'Bob (Loyal Customer)' },
    { id: 'charlie_streaker', name: 'Charlie (Daily User)' }
  ];

  console.log('\n📊 Initial Setup - Creating Users\n');

  // Scenario 1: New Customer Journey (Alice)
  console.log('🌟 Scenario 1: New Customer Journey (Alice)\n');
  
  let result;

  // First login
  result = await engine.calculateReward('alice_customer', { 
    action: 'login', 
    value: 1 
  });
  console.log(`✅ First Login: +${result.finalReward.totalPoints} points`);

  // First purchase
  result = await engine.calculateReward('alice_customer', { 
    action: 'purchase', 
    value: 99.99 
  });
  console.log(`💳 First Purchase ($99.99): +${result.finalReward.totalPoints} points`);
  if (result.bonuses.length > 0) {
    console.log(`   🎁 Bonuses: ${result.bonuses.map(b => b.reason).join(', ')}`);
  }

  // First review
  result = await engine.calculateReward('alice_customer', { 
    action: 'review', 
    value: 1 
  });
  console.log(`⭐ First Review: +${result.finalReward.totalPoints} points`);

  // Check Alice's stats
  let aliceStats = await engine.getUserStatistics('alice_customer');
  console.log(`📈 Alice's Total: ${aliceStats.totalPoints} points, ${aliceStats.tier} tier\n`);

  // Scenario 2: Building a Streak (Charlie)
  console.log('🔥 Scenario 2: Building a Login Streak (Charlie)\n');

  for (let day = 1; day <= 14; day++) {
    result = await engine.calculateReward('charlie_streaker', { 
      action: 'login', 
      value: 1 
    });
    
    if (day === 1 || day === 7 || day === 14) {
      console.log(`Day ${day}: +${result.finalReward.totalPoints} points (${result.modifiers.streak.toFixed(2)}x streak multiplier)`);
    }
  }

  let charlieStats = await engine.getUserStatistics('charlie_streaker');
  console.log(`📈 Charlie's Total: ${charlieStats.totalPoints} points, ${charlieStats.currentStreak} day streak\n`);

  // Scenario 3: Heavy Purchase Activity (Bob)
  console.log('💰 Scenario 3: Heavy Purchase Activity (Bob)\n');

  // Build up Bob with multiple purchases to reach higher tier
  const purchases = [
    { amount: 25.50, item: 'Coffee Mug' },
    { amount: 89.99, item: 'Bluetooth Speaker' },
    { amount: 199.99, item: 'Smart Watch' },
    { amount: 45.00, item: 'Wireless Headphones' },
    { amount: 150.00, item: 'Gaming Keyboard' },
    { amount: 299.99, item: 'Monitor' },
    { amount: 75.50, item: 'Desk Lamp' },
    { amount: 120.00, item: 'Office Chair' },
    { amount: 99.99, item: 'Webcam' },
    { amount: 499.99, item: 'Laptop Stand' }
  ];

  let totalPurchaseAmount = 0;
  let totalPurchasePoints = 0;

  for (let i = 0; i < purchases.length; i++) {
    const purchase = purchases[i];
    result = await engine.calculateReward('bob_loyalist', { 
      action: 'purchase', 
      value: purchase.amount 
    });
    
    totalPurchaseAmount += purchase.amount;
    totalPurchasePoints += result.finalReward.totalPoints;

    if ([0, 4, 9].includes(i)) { // Show 1st, 5th, and 10th purchase
      console.log(`Purchase ${i + 1} (${purchase.item} - $${purchase.amount}): +${result.finalReward.totalPoints} points`);
      if (result.bonuses.length > 0) {
        console.log(`   🎁 Bonuses: ${result.bonuses.map(b => b.reason).join(', ')}`);
      }
    }
  }

  let bobStats = await engine.getUserStatistics('bob_loyalist');
  console.log(`📈 Bob's Total: ${bobStats.totalPoints} points, ${bobStats.tier} tier`);
  console.log(`💸 Total Purchased: $${totalPurchaseAmount.toFixed(2)}, Points Earned: ${totalPurchasePoints}\n`);

  // Scenario 4: Mixed Activity with Time Bonuses
  console.log('⏰ Scenario 4: Time-Based Bonuses (Evening Activity)\n');

  // Simulate evening activity (18:00-20:00 = 1.5x multiplier)
  const eveningContext = { 
    timestamp: new Date().setHours(19, 0, 0, 0) // 7 PM
  };

  result = await engine.calculateReward('alice_customer', { 
    action: 'purchase', 
    value: 50.00 
  }, eveningContext);
  
  console.log(`🌆 Evening Purchase ($50.00): +${result.finalReward.totalPoints} points`);
  console.log(`   ⏰ Time Bonus: ${result.modifiers.timeBonus}x applied\n`);

  // Scenario 5: Social Engagement
  console.log('📱 Scenario 5: Social Engagement Activity\n');

  const socialActions = ['share', 'review', 'referral'];
  
  for (const action of socialActions) {
    result = await engine.calculateReward('charlie_streaker', { 
      action: action, 
      value: 1 
    });
    console.log(`${action.charAt(0).toUpperCase() + action.slice(1)}: +${result.finalReward.totalPoints} points`);
  }

  // Final Statistics
  console.log('\n📊 Final User Statistics\n');
  console.log('=========================================');

  for (const user of users) {
    const stats = await engine.getUserStatistics(user.id);
    console.log(`👤 ${user.name}:`);
    console.log(`   Total Points: ${stats.totalPoints}`);
    console.log(`   Current Streak: ${stats.currentStreak} days`);
    console.log(`   Tier: ${stats.tier.toUpperCase()}`);
    console.log(`   Achievements: ${stats.achievements.length}`);
    console.log(`   Total Activities: ${stats.totalCalculations}`);
    console.log('');
  }

  // Engine Statistics
  const engineStats = engine.getEngineStats();
  console.log('🔧 Engine Performance:');
  console.log(`   Total Users: ${engineStats.totalUsers}`);
  console.log(`   Total Calculations: ${engineStats.totalCalculations}`);
  console.log(`   Rules Loaded: ${engineStats.registeredRules}`);
  console.log(`   Version: ${engineStats.engineVersion}\n`);

  // Tier Progression Example
  console.log('🏆 Tier System Demonstration\n');
  console.log('Points Required for Tiers:');
  console.log('   Bronze: 0+ points');
  console.log('   Silver: 5,000+ points');
  console.log('   Gold: 10,000+ points');
  console.log('   Platinum: 20,000+ points');
  console.log('   Diamond: 50,000+ points\n');

  console.log('Tier Multipliers:');
  console.log('   Bronze: 1.0x');
  console.log('   Silver: 1.25x');
  console.log('   Gold: 1.5x');
  console.log('   Platinum: 2.0x');
  console.log('   Diamond: 2.5x\n');

  // Advanced Features Demo
  console.log('⚡ Advanced Features Demo\n');
  console.log('=========================================');

  // Test daily cap
  console.log('📅 Testing Daily Caps:');
  let dailyTotal = 0;
  for (let i = 0; i < 5; i++) {
    result = await engine.calculateReward('alice_customer', { 
      action: 'purchase', 
      value: 500 
    });
    dailyTotal += result.finalReward.totalPoints;
    
    if (result.finalReward.cappedBy) {
      console.log(`   Purchase ${i + 1}: +${result.finalReward.totalPoints} points (CAPPED by ${result.finalReward.cappedBy})`);
      break;
    } else {
      console.log(`   Purchase ${i + 1}: +${result.finalReward.totalPoints} points`);
    }
  }
  console.log(`   Daily Total: ${dailyTotal} points\n`);

  // Recent calculation history
  console.log('📜 Recent Calculation History (Last 5):');
  const recentHistory = engine.getCalculationHistory(null, 5);
  recentHistory.forEach((calc, index) => {
    console.log(`   ${index + 1}. ${calc.userId} - ${calc.action.action} - ${calc.finalReward.totalPoints} points`);
  });

  console.log('\n🎉 Demo Complete! FlexReward engine successfully processed all scenarios.');
  console.log('\n💡 Key Features Demonstrated:');
  console.log('   ✅ Base reward calculation for different actions');
  console.log('   ✅ Streak multipliers and tier progression');
  console.log('   ✅ Time-based bonuses and special events');
  console.log('   ✅ First-time and milestone bonuses');
  console.log('   ✅ Daily and monthly caps');
  console.log('   ✅ User statistics and achievement tracking');
  console.log('   ✅ Calculation history and audit trail');
}

// Run the demo
if (require.main === module) {
  runDemo().catch(error => {
    console.error('❌ Demo failed:', error);
    process.exit(1);
  });
}

module.exports = { runDemo };