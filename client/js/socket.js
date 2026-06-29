/**
 * socket.js — Socket.io client wrapper for auction page
 */

let socket = null;

function initSocket() {
  socket = io({ transports: ['websocket', 'polling'] });

  socket.on('connect', () => {
    console.log('🔌 Socket connected:', socket.id);
  });
  socket.on('disconnect', () => {
    console.log('🔌 Socket disconnected');
  });

  return socket;
}

function joinAuction(auctionId) {
  if (!socket) initSocket();
  socket.emit('joinAuction', auctionId);
}

function leaveAuction(auctionId) {
  socket?.emit('leaveAuction', auctionId);
}

function emitNewBid(auctionId, bid, auction) {
  socket?.emit('newBid', { auctionId, bid, auction });
}
