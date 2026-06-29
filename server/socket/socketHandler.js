/**
 * Socket.io Real-Time Event Handler
 */
const Auction = require('../models/Auction');
const Bid = require('../models/Bid');
const User = require('../models/User');

// Track online users per auction room
const onlineUsers = {};

const initSocket = (io) => {
  io.on('connection', (socket) => {
    const userId = socket.request.session?.passport?.user;
    console.log(`🔌 Socket connected: ${socket.id} (user: ${userId || 'guest'})`);

    // ─── Join Auction Room ───────────────────────────────────────────────────
    socket.on('joinAuction', (auctionId) => {
      socket.join(auctionId);
      if (!onlineUsers[auctionId]) onlineUsers[auctionId] = new Set();
      if (userId) onlineUsers[auctionId].add(userId);

      io.to(auctionId).emit('onlineCount', onlineUsers[auctionId].size);
      console.log(`📦 Socket ${socket.id} joined auction ${auctionId}`);
    });

    // ─── Leave Auction Room ──────────────────────────────────────────────────
    socket.on('leaveAuction', (auctionId) => {
      socket.leave(auctionId);
      if (onlineUsers[auctionId] && userId) {
        onlineUsers[auctionId].delete(userId);
        io.to(auctionId).emit('onlineCount', onlineUsers[auctionId].size);
      }
    });

    // ─── Real-Time Bid ────────────────────────────────────────────────────────
    // This is called by the REST API after a successful bid is saved.
    // The frontend calls this to broadcast the new bid.
    socket.on('newBid', async (data) => {
      const { auctionId, bid, auction } = data;

      // Broadcast updated bid to all in the room
      io.to(auctionId).emit('bidUpdate', {
        bid,
        currentBid: auction.currentBid,
        endTime: auction.endTime
      });

      // Notify watchers
      try {
        const Watchlist = require('../models/Watchlist');
        const watchers = await Watchlist.find({ auction: auctionId }).populate('user', '_id');
        watchers.forEach((w) => {
          // Emit personal notification to watcher's socket if connected
          io.emit(`notification:${w.user._id}`, {
            message: `New bid on a watched item: ₹${auction.currentBid}`
          });
        });
      } catch (e) {
        // Silently ignore watcher notification errors
      }
    });

    // ─── Countdown Sync ───────────────────────────────────────────────────────
    socket.on('requestCountdown', async (auctionId) => {
      try {
        const auction = await Auction.findById(auctionId).select('endTime status');
        if (auction) {
          socket.emit('countdownSync', {
            endTime: auction.endTime,
            status: auction.status
          });
        }
      } catch (e) {}
    });

    // ─── Auction Closed Event ─────────────────────────────────────────────────
    // Called by the auction auto-closer cron
    socket.on('auctionClosed', (data) => {
      io.to(data.auctionId).emit('auctionEnded', data);
    });

    // ─── Disconnect ───────────────────────────────────────────────────────────
    socket.on('disconnect', () => {
      Object.keys(onlineUsers).forEach((auctionId) => {
        if (onlineUsers[auctionId] && userId) {
          onlineUsers[auctionId].delete(userId);
          io.to(auctionId).emit('onlineCount', onlineUsers[auctionId].size);
        }
      });
      console.log(`🔌 Socket disconnected: ${socket.id}`);
    });
  });

  // ─── Auction Auto-Closer ─────────────────────────────────────────────────────
  // Runs every 30 seconds to close expired auctions
  setInterval(async () => {
    try {
      const expiredAuctions = await Auction.find({
        status: 'active',
        endTime: { $lt: new Date() }
      }).populate('seller winner');

      for (const auction of expiredAuctions) {
        auction.status = 'closed';

        // Determine winner (highest bidder)
        const highestBid = await Bid.findOne({ auction: auction._id })
          .sort({ amount: -1 })
          .populate('bidder');

        if (highestBid) {
          // Check reserve price
          if (auction.reservePrice > 0 && highestBid.amount < auction.reservePrice) {
            // Reserve not met — no sale
            io.to(auction._id.toString()).emit('auctionEnded', {
              auctionId: auction._id,
              status: 'reserve_not_met',
              message: 'Reserve price not met. Item unsold.'
            });
          } else {
            auction.winner = highestBid.bidder._id;
            // Notify winner
            await User.findByIdAndUpdate(highestBid.bidder._id, {
              $push: {
                notifications: {
                  message: `🎉 You won the auction for "${auction.title}"! Please proceed to payment.`,
                  read: false
                }
              }
            });
            // Notify seller
            await User.findByIdAndUpdate(auction.seller._id, {
              $push: {
                notifications: {
                  message: `Your auction "${auction.title}" has ended. Winner: ${highestBid.bidder.name}`,
                  read: false
                }
              }
            });
            io.to(auction._id.toString()).emit('auctionEnded', {
              auctionId: auction._id,
              winnerId: highestBid.bidder._id,
              winnerName: highestBid.bidder.name,
              winningBid: highestBid.amount,
              status: 'sold'
            });
          }
        } else {
          io.to(auction._id.toString()).emit('auctionEnded', {
            auctionId: auction._id,
            status: 'no_bids',
            message: 'No bids were placed. Auction closed.'
          });
        }

        await auction.save();
      }
    } catch (err) {
      console.error('Auto-closer error:', err);
    }
  }, 30000); // every 30 seconds
};

module.exports = { initSocket };
