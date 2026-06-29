/**
 * Payment Controller - Stripe Integration
 */
const stripe = require('../config/stripe');
const Transaction = require('../models/Transaction');
const Deposit = require('../models/Deposit');
const Auction = require('../models/Auction');
const User = require('../models/User');

// ─── Create Checkout Session (winner pays) ────────────────────────────────────
exports.createCheckout = async (req, res) => {
  try {
    const auction = await Auction.findById(req.params.auctionId).populate('seller');
    if (!auction) return res.status(404).json({ error: 'Auction not found.' });
    if (!auction.winner || auction.winner.toString() !== req.user._id.toString()) {
      return res.status(403).json({ error: 'You are not the winner of this auction.' });
    }

    const totalAmount = auction.currentBid + auction.shippingCost;

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'inr',
            product_data: {
              name: auction.title,
              description: `Winning bid: ₹${auction.currentBid} + Shipping: ₹${auction.shippingCost}`
            },
            unit_amount: Math.round(totalAmount * 100) // Stripe uses paise
          },
          quantity: 1
        }
      ],
      mode: 'payment',
      success_url: `${process.env.CLIENT_URL}/winner.html?auction=${auction._id}&session={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.CLIENT_URL}/auction.html?id=${auction._id}`,
      metadata: {
        auctionId: auction._id.toString(),
        buyerId: req.user._id.toString(),
        sellerId: auction.seller._id.toString()
      }
    });

    // Create pending transaction
    await Transaction.findOneAndUpdate(
      { auction: auction._id },
      {
        auction: auction._id,
        buyer: req.user._id,
        seller: auction.seller._id,
        amount: auction.currentBid,
        shippingCost: auction.shippingCost,
        totalAmount,
        stripePaymentIntentId: session.payment_intent || '',
        paymentStatus: 'pending'
      },
      { upsert: true, new: true }
    );

    res.json({ url: session.url });
  } catch (err) {
    console.error('Checkout error:', err);
    res.status(500).json({ error: 'Failed to create checkout session.' });
  }
};

// ─── Stripe Webhook ───────────────────────────────────────────────────────────
exports.webhook = async (req, res) => {
  const sig = req.headers['stripe-signature'];
  let event;

  try {
    event = stripe.webhooks.constructEvent(req.body, sig, process.env.STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    console.error('Webhook signature error:', err.message);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const { auctionId, buyerId, sellerId } = session.metadata;

    await Transaction.findOneAndUpdate(
      { auction: auctionId },
      {
        paymentStatus: 'completed',
        stripePaymentIntentId: session.payment_intent,
        receipt: session.receipt_url || ''
      }
    );

    // Notify seller
    await User.findByIdAndUpdate(sellerId, {
      $push: {
        notifications: {
          message: `Payment received for your auction. Funds will be credited to your wallet.`,
          read: false
        }
      }
    });
  }

  res.json({ received: true });
};

// ─── Deposit for Bidding ──────────────────────────────────────────────────────
exports.createDeposit = async (req, res) => {
  try {
    const auction = await Auction.findById(req.params.auctionId);
    if (!auction) return res.status(404).json({ error: 'Auction not found.' });

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'inr',
            product_data: { name: `Deposit: ${auction.title}` },
            unit_amount: Math.round(auction.depositAmount * 100)
          },
          quantity: 1
        }
      ],
      mode: 'payment',
      success_url: `${process.env.CLIENT_URL}/auction.html?id=${auction._id}&deposit=success`,
      cancel_url: `${process.env.CLIENT_URL}/auction.html?id=${auction._id}`,
      metadata: {
        auctionId: auction._id.toString(),
        userId: req.user._id.toString(),
        type: 'deposit'
      }
    });

    await Deposit.findOneAndUpdate(
      { user: req.user._id, auction: auction._id },
      {
        user: req.user._id,
        auction: auction._id,
        amount: auction.depositAmount,
        stripePaymentIntentId: session.payment_intent || '',
        refundStatus: 'held'
      },
      { upsert: true, new: true }
    );

    res.json({ url: session.url });
  } catch (err) {
    console.error('Deposit error:', err);
    res.status(500).json({ error: 'Failed to create deposit.' });
  }
};

// ─── Get Transaction for Auction (winner page) ────────────────────────────────
exports.getTransaction = async (req, res) => {
  try {
    const tx = await Transaction.findOne({ auction: req.params.auctionId })
      .populate('auction', 'title images currentBid shippingCost')
      .populate('buyer', 'name email')
      .populate('seller', 'name email');
    if (!tx) return res.status(404).json({ error: 'Transaction not found.' });
    res.json({ transaction: tx });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch transaction.' });
  }
};

// ─── Get User's Transaction History ──────────────────────────────────────────
exports.getMyTransactions = async (req, res) => {
  try {
    const transactions = await Transaction.find({
      $or: [{ buyer: req.user._id }, { seller: req.user._id }]
    })
      .populate('auction', 'title images')
      .sort({ createdAt: -1 });
    res.json({ transactions });
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch transactions.' });
  }
};
