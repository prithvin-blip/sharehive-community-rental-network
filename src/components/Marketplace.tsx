import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { collection, query, where, orderBy, onSnapshot, addDoc, serverTimestamp, doc, updateDoc, deleteDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Item, BroadcastRequest, User } from '../types';
import { useAuth } from '../hooks/useAuth';
import { AlertCircle, Clock, Filter, MapPin, MessageSquare, Tag, Zap, ShoppingBag, Share2, Check, Star } from 'lucide-react';

const CATEGORIES = ["All", "Hardware", "Electronic Gadgets", "Clothing/Accessories", "Notes/Books", "Vehicles", "Others"];

export function Marketplace() {
  const { user } = useAuth();
  const [items, setItems] = useState<Item[]>([]);
  const [broadcasts, setBroadcasts] = useState<BroadcastRequest[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [broadcastInput, setBroadcastInput] = useState('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  // Active borrow workflow state
  const [activeItem, setActiveItem] = useState<Item | null>(null);
  const [requestSent, setRequestSent] = useState(false);
  const [copied, setCopied] = useState(false);
  
  const [isChatMode, setIsChatMode] = useState(false);
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');

  const [owner, setOwner] = useState<User | null>(null);
  const [ownerReviews, setOwnerReviews] = useState<any[]>([]);
  const [showReviews, setShowReviews] = useState(false);

  const handleShare = () => {
    if (!activeItem) return;
    const url = `${window.location.origin}/?item=${activeItem.id}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const closeModal = () => {
    window.history.replaceState({}, '', window.location.pathname);
    setActiveItem(null);
    setIsChatMode(false);
    setShowReviews(false);
    setRequestSent(false);
  };

  useEffect(() => {
    if (!activeItem) {
      setOwner(null);
      setOwnerReviews([]);
      return;
    }

    const unsubOwner = onSnapshot(doc(db, 'users', activeItem.ownerId), (docSnap) => {
      if (docSnap.exists()) {
        setOwner({ id: docSnap.id, ...docSnap.data() } as User);
      }
    });

    const unsubOwnerReviews = onSnapshot(query(collection(db, 'reviews'), where('revieweeId', '==', activeItem.ownerId), where('type', '==', 'borrower_to_lender')), (snap) => {
      setOwnerReviews(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubOwner();
      unsubOwnerReviews();
    };
  }, [activeItem]);

  useEffect(() => {
    if (!activeItem || !isChatMode || !user) return;

    const qSender = query(
      collection(db, 'messages'),
      where('itemId', '==', activeItem.id),
      where('senderId', '==', user.id)
    );
    const qReceiver = query(
      collection(db, 'messages'),
      where('itemId', '==', activeItem.id),
      where('receiverId', '==', user.id)
    );

    let senderMsgs: any[] = [];
    let receiverMsgs: any[] = [];

    const handleUpdate = () => {
      const map = new Map<string, any>();
      [...senderMsgs, ...receiverMsgs].forEach(m => map.set(m.id, m));
      const relevantMsgs = Array.from(map.values());
      relevantMsgs.sort((a, b) => {
        const timeA = a.createdAt?.toMillis?.() || Date.now();
        const timeB = b.createdAt?.toMillis?.() || Date.now();
        return timeA - timeB;
      });
      setMessages(relevantMsgs);

      relevantMsgs.forEach(m => {
        if (m.receiverId === user.id && m.unread) {
          updateDoc(doc(db, 'messages', m.id), { unread: false }).catch(console.error);
        }
      });
    };

    const unsubSender = onSnapshot(qSender, (snapshot) => {
      senderMsgs = snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) }));
      handleUpdate();
    }, (error) => handleFirestoreError(error, OperationType.GET, 'messages'));
    
    const unsubReceiver = onSnapshot(qReceiver, (snapshot) => {
      receiverMsgs = snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) }));
      handleUpdate();
    }, (error) => handleFirestoreError(error, OperationType.GET, 'messages'));

    return () => {
      unsubSender();
      unsubReceiver();
    };
  }, [activeItem, isChatMode, user]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !user || !activeItem) return;

    try {
      const isOwner = user.id === activeItem.ownerId;
      // if owner is sending, message goes to the person they are talking to in the marketplace?
      // Wait, in marketplace, owner sees "Your Item", but who are they talking to?
      // In Marketplace, the ownerId shouldn't send messages here because they don't have a specific thread selected unless they use Profile.
      // For now, let's just keep the receiver as ownerId unless it's the owner (which shouldn't happen here usually)
      await addDoc(collection(db, 'messages'), {
        itemId: activeItem.id,
        senderId: user.id,
        receiverId: activeItem.ownerId,
        content: newMessage.trim(),
        createdAt: serverTimestamp(),
        unread: true
      });
      setNewMessage('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'messages');
    }
  };

  useEffect(() => {
    const itemsQuery = query(
      collection(db, 'items'),
      where('status', '==', 'available'),
      orderBy('createdAt', 'desc')
    );
    
    const unsubItems = onSnapshot(itemsQuery, (snapshot) => {
      const fetchedItems = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Item));
      setItems(fetchedItems);
      setLoading(false);
    }, (error) => handleFirestoreError(error, OperationType.GET, 'items'));

    const broadcastsQuery = query(
      collection(db, 'broadcasts'),
      where('status', '==', 'open'),
      orderBy('createdAt', 'desc')
    );

    const unsubBroadcasts = onSnapshot(broadcastsQuery, (snapshot) => {
      const activeBroadcasts = snapshot.docs
        .map(doc => ({ id: doc.id, ...doc.data() } as BroadcastRequest))
        .filter(b => {
          if (!b.createdAt) return true; // optimistic local update
          const createdTime = typeof b.createdAt === 'number' ? b.createdAt : (b.createdAt as any).toMillis?.();
          if (createdTime) {
            return createdTime > Date.now() - 24 * 60 * 60 * 1000;
          }
          return true;
        });
      setBroadcasts(activeBroadcasts);
    }, (error) => handleFirestoreError(error, OperationType.GET, 'broadcasts'));

    return () => {
      unsubItems();
      unsubBroadcasts();
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const itemId = params.get('item');
    if (itemId && items.length > 0 && !activeItem) {
      const targetItem = items.find(i => i.id === itemId);
      if (targetItem) {
        setActiveItem(targetItem);
      }
    }
  }, [items]);

  const handleCreateBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastInput.trim() || !user) return;
    try {
      await addDoc(collection(db, 'broadcasts'), {
        title: broadcastInput,
        requesterId: user.id,
        createdAt: serverTimestamp(),
        status: 'open'
      });
      setBroadcastInput('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'broadcasts');
    }
  };

  const handleBorrow = async (item: Item) => {
    if (!user) return;
    try {
      // 1. Create Transaction Document
      const txRef = await addDoc(collection(db, 'transactions'), {
        itemId: item.id,
        borrowerId: user.id,
        lenderId: item.ownerId,
        status: 'pending',
        price: item.price,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      
      // Automatic deletion of broadcast if borrower got what they wanted
      const matchingBroadcast = broadcasts.find(b => b.requesterId === user.id && b.title.toLowerCase() === item.title.toLowerCase());
      if (matchingBroadcast) {
        handleDeleteBroadcast(matchingBroadcast.id);
      }
      
      setRequestSent(true);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'transactions');
    }
  };

  const handleDeleteBroadcast = async (broadcastId: string) => {
    try {
      await deleteDoc(doc(db, 'broadcasts', broadcastId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'broadcasts');
    }
  };

  const filteredItems = selectedCategory === "All" 
    ? items 
    : items.filter(item => item.category === selectedCategory);

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Emergency Broadcast Board */}
      <div className="bg-red-50 border border-red-100 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-4 text-red-600">
          <Zap className="w-5 h-5 fill-red-600" />
          <h2 className="text-lg font-bold">Emergency Broadcasts</h2>
        </div>
        <form onSubmit={handleCreateBroadcast} className="flex gap-3 mb-6">
          <input
            type="text"
            value={broadcastInput}
            onChange={(e) => setBroadcastInput(e.target.value)}
            placeholder="E.g., Need a Scientific Calculator urgently in Block A!"
            className="flex-1 px-4 py-2 rounded-xl border-gray-200 shadow-sm focus:ring-red-500 focus:border-red-500"
          />
          <button type="submit" className="px-6 py-2 bg-red-600 text-white font-medium rounded-xl hover:bg-red-700 transition">
            Broadcast
          </button>
        </form>
        <div className="space-y-3">
          {broadcasts.map(b => (
            <div key={b.id} className="flex items-center justify-between bg-white p-4 rounded-xl border border-red-100 shadow-sm">
              <div>
                <p className="font-semibold text-gray-900">{b.title}</p>
                <div className="text-xs text-gray-500 mt-1 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>Just now</span>
                </div>
              </div>
              {b.requesterId !== user?.id ? (
                <button 
                  onClick={() => navigate(`/sell?title=${encodeURIComponent(b.title)}`)}
                  className="text-sm font-medium text-red-600 hover:text-red-700 px-3 py-1 bg-red-50 hover:bg-red-100 transition rounded-lg"
                >
                  I have this
                </button>
              ) : (
                <button 
                  onClick={() => handleDeleteBroadcast(b.id)}
                  className="text-sm font-medium text-gray-500 hover:text-red-600 px-3 py-1 hover:bg-red-50 transition rounded-lg"
                >
                  Delete
                </button>
              )}
            </div>
          ))}
          {broadcasts.length === 0 && (
            <p className="text-sm text-gray-500">No active emergency requests.</p>
          )}
        </div>
      </div>

      {/* Marketplace Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Latest Arrivals</h1>
        <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-2 sm:pb-0 hide-scrollbar">
          <Filter className="w-4 h-4 text-gray-400 shrink-0" />
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                selectedCategory === cat 
                  ? 'bg-slate-900 text-white' 
                  : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Items Grid */}
      {loading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto"></div>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-2xl border border-gray-100">
          <ShoppingBag className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900">No items found</h3>
          <p className="text-gray-500 mt-1">Try changing the category filter.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredItems.map(item => (
            <motion.div
              layoutId={`item-${item.id}`}
              onClick={() => { setActiveItem(item); setRequestSent(false); }}
              key={item.id}
              className="bg-white rounded-2xl border border-gray-100 overflow-hidden hover:shadow-lg transition-all cursor-pointer group"
            >
              <div className="aspect-[4/3] bg-gray-100 relative overflow-hidden">
                {item.images && item.images.length > 0 ? (
                  <img src={item.images[0]} alt={item.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-400">
                    <Tag className="w-8 h-8" />
                  </div>
                )}
                <div className="absolute top-3 right-3 bg-white/90 backdrop-blur-sm px-2.5 py-1 rounded-full text-xs font-bold text-gray-900">
                  ₹{item.price}/{item.priceType === 'hour' ? 'hr' : 'day'}
                </div>
              </div>
              <div className="p-5">
                <p className="text-xs font-semibold text-indigo-600 uppercase tracking-wider mb-1">{item.category}</p>
                <h3 className="font-bold text-gray-900 text-lg mb-1 truncate">{item.title}</h3>
                <p className="text-sm text-gray-500 line-clamp-2">{item.description}</p>
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Item Detail View Modal */}
      {activeItem && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/40 backdrop-blur-sm transition-all">
          <motion.div
            layoutId={`item-${activeItem.id}`}
            className="bg-white rounded-t-3xl sm:rounded-3xl w-full sm:max-w-2xl overflow-hidden shadow-2xl relative flex flex-col h-[95vh] sm:h-auto sm:max-h-[90vh]"
          >
            <div className="absolute top-4 right-4 z-10 flex gap-2">
              {owner && (
                <button
                  onClick={() => {
                    setShowReviews(true);
                    setIsChatMode(false);
                  }}
                  className="bg-black/20 hover:bg-black/40 text-white rounded-full px-3 py-1.5 transition flex items-center justify-center gap-1.5 text-sm font-bold shadow-sm backdrop-blur-md"
                  title="View Lender Details & Reviews"
                >
                  <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                  {ownerReviews.length > 0 ? (ownerReviews.reduce((sum, r) => sum + r.rating, 0) / ownerReviews.length).toFixed(1) : (owner.lenderRating > 0 ? owner.lenderRating.toFixed(1) : 'New')}
                </button>
              )}
              <button 
                onClick={handleShare}
                className="bg-black/20 hover:bg-black/40 text-white rounded-full p-2 transition flex items-center justify-center"
                title="Share Item"
              >
                {copied ? <Check className="w-5 h-5 text-green-400" /> : <Share2 className="w-5 h-5" />}
              </button>
              <button 
                onClick={closeModal}
                className="bg-black/20 hover:bg-black/40 text-white rounded-full p-2 transition flex items-center justify-center"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className={`${isChatMode || showReviews ? 'h-24 sm:h-32' : 'h-64 sm:h-80'} bg-gray-100 flex-shrink-0 transition-all duration-300`}>
               {activeItem.images && activeItem.images.length > 0 ? (
                  <img src={activeItem.images[0]} alt={activeItem.title} className="w-full h-full object-cover" />
               ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gray-200">
                    <Tag className="w-16 h-16 text-gray-400" />
                  </div>
               )}
            </div>
            <div className="p-6 sm:p-8 flex-1 overflow-y-auto flex flex-col">
              {showReviews && owner ? (
                <div className="flex flex-col h-full min-h-[300px]">
                  <div className="flex items-center justify-between mb-6 pb-4 border-b border-gray-100 shrink-0">
                    <div className="flex items-center gap-4">
                      <img 
                        src={owner.photoURL || 'https://api.dicebear.com/7.x/avataaars/svg?seed=fallback'} 
                        alt={owner.displayName}
                        className="w-12 h-12 rounded-full object-cover border border-gray-200"
                      />
                      <div>
                        <h3 className="font-bold text-gray-900 text-lg">{owner.displayName}</h3>
                        <p className="text-sm text-gray-500">Lender rating & reviews</p>
                      </div>
                    </div>
                    <button onClick={() => setShowReviews(false)} className="text-sm font-semibold px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition">Back to Details</button>
                  </div>
                  <div className="flex-1 overflow-y-auto space-y-4">
                    {ownerReviews.length === 0 ? (
                      <div className="text-center py-8">
                        <Star className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                        <p className="text-gray-500">No reviews yet.</p>
                      </div>
                    ) : (
                      ownerReviews.map(review => (
                        <div key={review.id} className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                          <div className="flex justify-between items-start mb-2">
                             <div className="flex gap-1">
                               {[1,2,3,4,5].map(star => (
                                 <Star key={star} className={`w-4 h-4 ${star <= review.rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-200'}`} />
                               ))}
                             </div>
                             <span className="text-xs text-gray-400">
                               {review.createdAt ? new Date(review.createdAt.toMillis()).toLocaleDateString() : 'Recent'}
                             </span>
                          </div>
                          <p className="text-sm text-gray-800">{review.comment}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              ) : !isChatMode ? (
                <>
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <p className="text-sm font-semibold text-indigo-600 mb-1">{activeItem.category}</p>
                      <h2 className="text-2xl font-bold text-gray-900">{activeItem.title}</h2>
                    </div>
                    <div className="text-right">
                      <p className="text-3xl font-bold text-gray-900">₹{activeItem.price}</p>
                      <p className="text-sm text-gray-500">per {activeItem.priceType === 'hour' ? 'hour' : 'day'}</p>
                    </div>
                  </div>
                  
                  <div className="prose prose-sm text-gray-600 mb-6">
                    <p>{activeItem.description}</p>
                  </div>

                  <div className="bg-yellow-50 border border-yellow-100 rounded-xl p-4 mb-8">
                    <h4 className="font-semibold text-yellow-800 mb-2 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4" />
                      Handling Expectations
                    </h4>
                    <p className="text-sm text-yellow-700">{activeItem.expectations || "Treat the item with care and return it in exactly the same condition."}</p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-4 mt-auto">
                    <button
                      onClick={() => setIsChatMode(true)}
                      className="flex-1 py-3 px-4 rounded-xl font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 transition flex items-center justify-center gap-2"
                      disabled={activeItem.ownerId === user?.id}
                    >
                      <MessageSquare className="w-5 h-5" />
                      {activeItem.ownerId === user?.id ? 'Your Item' : 'Interested / Negotiate'}
                    </button>
                    <button
                      onClick={() => handleBorrow(activeItem)}
                      className={`flex-1 py-3 px-4 rounded-xl font-bold transition flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed ${
                        requestSent 
                          ? 'bg-emerald-600 text-white hover:bg-emerald-700' 
                          : 'text-white bg-slate-900 hover:bg-slate-800'
                      }`}
                      disabled={activeItem.ownerId === user?.id || requestSent}
                    >
                      {requestSent ? <Check className="w-5 h-5" /> : <Zap className="w-5 h-5" />}
                      {requestSent ? 'Request Sent' : 'Borrow Now'}
                    </button>
                  </div>
                </>
              ) : (
                <div className="flex flex-col h-full min-h-[300px]">
                  <div className="flex items-center justify-between mb-4 pb-4 border-b border-gray-100 shrink-0">
                    <div>
                      <h3 className="font-bold text-gray-900 text-lg">Message Lender</h3>
                      <p className="text-sm text-gray-500">About: {activeItem.title}</p>
                    </div>
                    <button onClick={() => setIsChatMode(false)} className="text-sm font-semibold px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg transition">Back to Details</button>
                  </div>
                  
                  <div className="flex-1 overflow-y-auto mb-4 space-y-3 pr-2 min-h-[200px]">
                    {messages.length === 0 ? (
                      <div className="h-full flex flex-col items-center justify-center text-center">
                        <MessageSquare className="w-10 h-10 text-gray-300 mb-3" />
                        <p className="text-gray-500 font-medium">No messages yet</p>
                        <p className="text-sm text-gray-400 mt-1">Say hi to start the conversation!</p>
                      </div>
                    ) : (
                      messages.map(msg => (
                        <div key={msg.id} className={`flex ${msg.senderId === user?.id ? 'justify-end' : 'justify-start'}`}>
                          <div className={`px-4 py-2.5 rounded-2xl max-w-[85%] ${msg.senderId === user?.id ? 'bg-indigo-600 text-white rounded-br-sm' : 'bg-gray-100 text-gray-800 rounded-bl-sm'}`}>
                            <p className="text-sm leading-relaxed">{msg.content}</p>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  
                  <form onSubmit={handleSendMessage} className="flex gap-2 shrink-0">
                    <input 
                      type="text" 
                      value={newMessage} 
                      onChange={e => setNewMessage(e.target.value)} 
                      placeholder="Type a message..." 
                      className="flex-1 px-4 py-3 border border-gray-200 rounded-xl focus:border-indigo-500 outline-none transition shadow-sm" 
                    />
                    <button type="submit" disabled={!newMessage.trim()} className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 disabled:opacity-50 transition shadow-sm">Send</button>
                  </form>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
