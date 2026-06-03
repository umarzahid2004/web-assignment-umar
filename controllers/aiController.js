/**
 * Controllers for the mock AI endpoints to demonstrate Role-Based Access Control (RBAC).
 */

// Accessible to Free_User, Premium_User, and Admin
const getFreeModel = (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      model: 'AI-Genius Lite (GPT-3.5 Equivalent)',
      accessLevel: 'Free',
      response: 'Rayleigh scattering causes the sky to look blue. Light from the Sun is scattered by particles in Earth\'s atmosphere in all directions.'
    });
  } catch (err) {
    next(err);
  }
};

// Accessible to Premium_User and Admin only
const runPremiumModel = (req, res, next) => {
  try {
    const { prompt } = req.body;

    if (!prompt) {
      return res.status(400).json({
        success: false,
        error: 'Please provide a prompt for the premium model'
      });
    }

    res.status(200).json({
      success: true,
      model: 'AI-Genius Ultra Pro (GPT-4o Equivalent)',
      accessLevel: 'Premium',
      promptReceived: prompt,
      response: `Synthesis Complete: Hashing prompt tensors. Based on the query "${prompt}", we simulated 10,000 parameter permutations. Recommended action path resolved with 99.8% confidence.`,
      usage: {
        promptTokens: 42,
        completionTokens: 85,
        totalTokens: 127
      }
    });
  } catch (err) {
    next(err);
  }
};

// Accessible to Admin only
const purgeCache = (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      message: 'AI-Genius System Cache cleared successfully',
      statistics: {
        cacheSizeBefore: '1.42 GB',
        cacheSizeAfter: '0.00 KB',
        activeSessionsRetained: true,
        tensorsPurged: 4502
      }
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getFreeModel,
  runPremiumModel,
  purgeCache
};
