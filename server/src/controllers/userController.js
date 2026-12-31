import User from '../models/User.js';
import Fund from '../models/Fund.js';
import Transaction from '../models/Transaction.js';
import Bill from '../models/Bill.js';

export async function updateProfile(req, res, next) {
  try {
    const { name, businessName, phone, preferences } = req.body;
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    if (name !== undefined) user.name = name.trim();
    if (businessName !== undefined) user.businessName = businessName.trim();
    if (phone !== undefined) user.phone = phone.trim();
    if (preferences) {
      user.preferences = {
        ...user.preferences.toObject(),
        ...preferences,
      };
    }

    await user.save();
    res.json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        businessName: user.businessName,
        phone: user.phone,
        preferences: user.preferences,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function exportUserData(req, res, next) {
  try {
    const [funds, transactions, bills] = await Promise.all([
      Fund.find({ userId: req.user._id }).lean(),
      Transaction.find({ userId: req.user._id }).lean(),
      Bill.find({ userId: req.user._id }).lean(),
    ]);

    res.json({
      exportedAt: new Date().toISOString(),
      user: {
        name: req.user.name,
        email: req.user.email,
        businessName: req.user.businessName,
      },
      funds,
      transactions,
      bills,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteAllFinancialData(req, res, next) {
  try {
    await Promise.all([
      Fund.deleteMany({ userId: req.user._id }),
      Transaction.deleteMany({ userId: req.user._id }),
      Bill.deleteMany({ userId: req.user._id }),
    ]);
    res.json({ message: 'All funds, transactions, and bills have been permanently deleted.' });
  } catch (err) {
    next(err);
  }
}
