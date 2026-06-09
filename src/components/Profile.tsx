import React, { useState, useEffect, useMemo } from 'react';
import { collection, query, where, orderBy, onSnapshot, doc, updateDoc, deleteDoc, serverTimestamp, addDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { Item, Transaction, User } from '../types';
import { useAuth } from '../hooks/useAuth';
import { LocationMap } from './LocationMap';
import { CheckCircle2, ChevronRight, MapPin, Navigation, Package, Star, Clock, Edit2, Trash2, Save, X, AlertTriangle, Loader2, Sparkles, Camera } from 'lucide-react';

export function Profile() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'lent' | 'borrowed' | 'reviews' | 'messages'>('lent');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [items, setItems] = useState<Record<string, Item>>({});
  const [inboxMessages, setInboxMessages] = useState<any[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  
  const myOwnedItems = useMemo(() => {
    if (!user) return [];
    return (Object.values(items) as Item[]).filter(item => item.ownerId === user.id);
  }, [items, user]);

  const [itemToUnlist, setItemToUnlist] = useState<Item | null>(null);
  const [editingItem, setEditingItem] = useState<Item | null>(null);
  const [editFormData, setEditFormData] = useState({
    title: '',
    category: '',
    description: '',
    price: '',
    priceType: 'day' as 'hour' | 'day',
    expectations: '',
    images: [] as string[]
  });
  const [isValidatingEditDesc, setIsValidatingEditDesc] = useState(false);
  const [editDescError, setEditDescError] = useState<string | null>(null);
  const [isValidatingEditImage, setIsValidatingEditImage] = useState(false);
  const [editImageError, setEditImageError] = useState<string | null>(null);
  
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editPhoneNumber, setEditPhoneNumber] = useState("");
  const [editPhotoURL, setEditPhotoURL] = useState("");

  const handleEditProfileStart = () => {
    if (!user) return;
    setEditDisplayName(user.displayName || "");
    setEditPhoneNumber(user.phoneNumber || "");
    setEditPhotoURL(user.photoURL || "");
    setIsEditingProfile(true);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 256;
        const MAX_HEIGHT = 256;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
          setEditPhotoURL(dataUrl);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async () => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.id), {
        displayName: editDisplayName.trim(),
        phoneNumber: editPhoneNumber.trim(),
        photoURL: editPhotoURL.trim()
      });
      setIsEditingProfile(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'users');
    }
  };

  const [showLocationInput, setShowLocationInput] = useState<string | null>(null);
  const [locationValue, setLocationValue] = useState("");
  const [handoverTxId, setHandoverTxId] = useState<string | null>(null);
  const [claimsChecked, setClaimsChecked] = useState(false);
  const [returnTxId, setReturnTxId] = useState<string | null>(null);
  const [returnRating, setReturnRating] = useState(5);
  const [returnFeedback, setReturnFeedback] = useState("");
  const [borrowerReviewTxId, setBorrowerReviewTxId] = useState<string | null>(null);
  const [borrowerRating, setBorrowerRating] = useState(5);
  const [borrowerFeedback, setBorrowerFeedback] = useState("");

  const handleReturnSubmit = async (tx: Transaction) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'transactions', tx.id), {
        status: 'returned',
        updatedAt: serverTimestamp()
      });
      await addDoc(collection(db, 'reviews'), {
        transactionId: tx.id,
        reviewerId: user.id,
        revieweeId: tx.borrowerId,
        type: 'lender_to_borrower',
        rating: returnRating,
        comment: returnFeedback,
        createdAt: serverTimestamp()
      });
      setReturnTxId(null);
      setReturnRating(5);
      setReturnFeedback("");
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'transactions');
    }
  };

  const handleRentAgain = async (itemId: string) => {
    try {
      await updateDoc(doc(db, 'items', itemId), {
        status: 'available'
      });
      alert('Item is available for rent again!');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'items');
    }
  };

  const handleEditItem = (item: Item) => {
    setEditingItem(item);
    setEditFormData({
      title: item.title,
      category: item.category,
      description: item.description || '',
      price: String(item.price || ''),
      priceType: item.priceType || 'day',
      expectations: item.expectations || '',
      images: item.images || []
    });
    setEditDescError(null);
    setEditImageError(null);
  };

  const handleEditImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsValidatingEditImage(true);
    setEditImageError(null);

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);

        const base64Image = canvas.toDataURL('image/jpeg', 0.8);
        setEditFormData(prev => ({...prev, images: [base64Image]}));

        try {
          const response = await fetch('/api/validate-image', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              image: base64Image,
              title: editFormData.title || editingItem?.title,
              category: editFormData.category || editingItem?.category
            })
          });

          if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error || 'Failed to analyze image.');
          }

          const result = await response.json();
          if (!result.isRelevant) {
             setEditImageError(result.reason || "This image does not appear to match the item.");
          }
        } catch (error: any) {
          setEditImageError(error.message || 'Unable to scan image for AI validation.');
        } finally {
          setIsValidatingEditImage(false);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleUpdateItem = async () => {
    if (!editingItem) return;

    if (editFormData.description !== editingItem.description) {
      setIsValidatingEditDesc(true);
      setEditDescError(null);
      try {
        const response = await fetch('/api/validate-description', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            description: editFormData.description,
            title: editingItem.title,
            category: editingItem.category
          })
        });

        if (!response.ok) {
          const errData = await response.json();
          throw new Error(errData.error || 'Failed to inspect product description text.');
        }

        const result = await response.json();
        if (!result.isValid) {
          setEditDescError(result.reason || "This description appears to be irrelevant or containing meaningless characters.");
          setIsValidatingEditDesc(false);
          return; // Stop update on failure
        }
      } catch (error: any) {
         setEditDescError(error.message || 'Unable to scan description for validation.');
         setIsValidatingEditDesc(false);
         return; // Stop update on failure
      }
      setIsValidatingEditDesc(false);
    }

    try {
      await updateDoc(doc(db, 'items', editingItem.id), {
        description: editFormData.description,
        price: Number(editFormData.price),
        priceType: editFormData.priceType,
        expectations: editFormData.expectations,
        images: editFormData.images
      });
      setEditingItem(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'items');
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    if (!confirm('Are you sure you want to delete this listing permanently?')) return;
    try {
      await deleteDoc(doc(db, 'items', itemId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'items');
    }
  };

  const handleUnlist = async (itemId: string) => {
    try {
      await updateDoc(doc(db, 'items', itemId), {
        status: 'unlisted'
      });
      alert('Item listing has been paused.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'items');
    }
  };

  const handleBorrowerReviewSubmit = async (tx: Transaction) => {
    if (!user) return;
    try {
      await addDoc(collection(db, 'reviews'), {
        transactionId: tx.id,
        reviewerId: user.id,
        revieweeId: tx.lenderId,
        itemId: tx.itemId,
        type: 'borrower_to_lender',
        rating: borrowerRating,
        comment: borrowerFeedback,
        createdAt: serverTimestamp()
      });
      setBorrowerReviewTxId(null);
      setBorrowerRating(5);
      setBorrowerFeedback("");
      alert('Review submitted!');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'reviews');
    }
  };

  const [reviewsGiven, setReviewsGiven] = useState<Record<string, any>>({});
  const [reviewsReceived, setReviewsReceived] = useState<any[]>([]);
  const [reviewsReceivedMap, setReviewsReceivedMap] = useState<Record<string, any>>({});
  
  useEffect(() => {
    if (!user) return;
    const txQuery = query(
      collection(db, 'transactions'),
      where(activeTab === 'lent' ? 'lenderId' : 'borrowerId', '==', user.id),
      orderBy('updatedAt', 'desc')
    );

    const unsubTx = onSnapshot(txQuery, async (snapshot) => {
      const txs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Transaction));
      setTransactions(txs);
    }, (error) => handleFirestoreError(error, OperationType.GET, 'transactions'));
    return () => unsubTx();
  }, [user, activeTab]);

  useEffect(() => {
    if (!user) return;
    const reviewGivenQuery = query(collection(db, 'reviews'), where('reviewerId', '==', user.id));
    const unsubGiven = onSnapshot(reviewGivenQuery, (snapshot) => {
        const reviewMap: Record<string, any> = {};
        snapshot.docs.forEach(doc => {
            const data = doc.data();
            reviewMap[data.transactionId] = { id: doc.id, ...data };
        });
        setReviewsGiven(reviewMap);
    }, (error) => handleFirestoreError(error, OperationType.GET, 'reviews'));

    const reviewReceivedQuery = query(collection(db, 'reviews'), where('revieweeId', '==', user.id));
    const unsubReceived = onSnapshot(reviewReceivedQuery, (snapshot) => {
        const revs = snapshot.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) }));
        revs.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
        setReviewsReceived(revs);
        const map: Record<string, any> = {};
        revs.forEach(r => map[r.transactionId] = r);
        setReviewsReceivedMap(map);
    }, (error) => handleFirestoreError(error, OperationType.GET, 'reviews'));

    let senderMsgs: any[] = [];
    let receiverMsgs: any[] = [];

    const handleUpdate = () => {
        const map = new Map<string, any>();
        [...senderMsgs, ...receiverMsgs].forEach(m => map.set(m.id, m));
        const allMsgs = Array.from(map.values());
        allMsgs.sort((a,b) => (a.createdAt?.toMillis?.() || Date.now()) - (b.createdAt?.toMillis?.() || Date.now()));
        setInboxMessages(allMsgs);
    };

    const unsubSender = onSnapshot(query(collection(db, 'messages'), where('senderId', '==', user.id)), snap => {
        senderMsgs = snap.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) }));
        handleUpdate();
    }, (error) => handleFirestoreError(error, OperationType.GET, 'messages'));

    const unsubReceiver = onSnapshot(query(collection(db, 'messages'), where('receiverId', '==', user.id)), snap => {
        receiverMsgs = snap.docs.map(doc => ({ id: doc.id, ...(doc.data() as any) }));
        handleUpdate();
    }, (error) => handleFirestoreError(error, OperationType.GET, 'messages'));

    return () => {
      unsubGiven();
      unsubReceived();
      unsubSender();
      unsubReceiver();
    };
  }, [user]);

  useEffect(() => {
    // In real app, only query needed items. For simplicity here:
    const itemQuery = query(collection(db, 'items'));
    const unsub = onSnapshot(itemQuery, (snapshot) => {
        const itemMap: Record<string, Item> = {};
        snapshot.docs.forEach(doc => {
            itemMap[doc.id] = { id: doc.id, ...doc.data() } as Item;
        });
        setItems(itemMap);
    }, (error) => handleFirestoreError(error, OperationType.GET, 'items'));
    return () => unsub();
  }, []);

  const [selectedReviewTx, setSelectedReviewTx] = useState<Transaction | null>(null);
  const [borrowerProfile, setBorrowerProfile] = useState<User | null>(null);
  const [borrowerProfileReviews, setBorrowerProfileReviews] = useState<any[]>([]);

  useEffect(() => {
    if (!selectedReviewTx) {
      setBorrowerProfile(null);
      setBorrowerProfileReviews([]);
      return;
    }

    const unsubUser = onSnapshot(doc(db, 'users', selectedReviewTx.borrowerId), (snap) => {
      if (snap.exists()) {
        setBorrowerProfile({ id: snap.id, ...snap.data() } as User);
      }
    });

    const unsubReviews = onSnapshot(query(collection(db, 'reviews'), where('revieweeId', '==', selectedReviewTx.borrowerId), where('type', '==', 'lender_to_borrower')), (snap) => {
      setBorrowerProfileReviews(snap.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    return () => {
      unsubUser();
      unsubReviews();
    };
  }, [selectedReviewTx]);

  const handleApproveTransaction = async (txId: string, itemId: string) => {
    if (!locationValue.trim()) return;
    try {
      await updateDoc(doc(db, 'items', itemId), {
        status: 'rented'
      });
      await updateDoc(doc(db, 'transactions', txId), {
        status: 'handover_pending',
        pickupLocation: locationValue,
        updatedAt: serverTimestamp()
      });
      setShowLocationInput(null);
      setLocationValue("");
      if (selectedReviewTx?.id === txId) {
        setSelectedReviewTx(null);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'transactions');
    }
  };

  const handleRejectTransaction = async (tx: Transaction) => {
    try {
      await updateDoc(doc(db, 'transactions', tx.id), {
        status: 'rejected',
        updatedAt: serverTimestamp()
      });
      setSelectedReviewTx(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'transactions');
    }
  };

  const handleCancelRequest = async (tx: Transaction) => {
    try {
      await updateDoc(doc(db, 'transactions', tx.id), {
        status: 'cancelled',
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'transactions');
    }
  };

  const handleConfirmHandover = async (tx: Transaction) => {
      try {
          await updateDoc(doc(db, 'transactions', tx.id), {
            status: 'active',
            lenderClaimsConfirmed: true,
            updatedAt: serverTimestamp()
          });
      } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, 'transactions');
      }
  }

  const threads = useMemo(() => {
    const map = new Map<string, { threadId: string, itemId: string, otherUserId: string, messages: any[], item?: Item }>();
    inboxMessages.forEach(msg => {
       const otherUserId = msg.senderId === user?.id ? msg.receiverId : msg.senderId;
       const threadId = `${msg.itemId}_${otherUserId}`;
       if (!map.has(threadId)) {
           map.set(threadId, { threadId, itemId: msg.itemId, otherUserId, messages: [], item: items[msg.itemId] });
       }
       map.get(threadId)!.messages.push(msg);
    });
    const threadArray = Array.from(map.values());
    threadArray.forEach(t => t.messages.sort((a,b) => (a.createdAt?.toMillis?.() || Date.now()) - (b.createdAt?.toMillis?.() || Date.now())));
    // sort threads by latest message
    threadArray.sort((a, b) => {
      const aLast = a.messages[a.messages.length - 1];
      const bLast = b.messages[b.messages.length - 1];
      const aTime = aLast?.createdAt?.toMillis?.() || Date.now();
      const bTime = bLast?.createdAt?.toMillis?.() || Date.now();
      return bTime - aTime;
    });
    return threadArray;
  }, [inboxMessages, user?.id, items]);

  const activeThread = threads.find(t => t.threadId === activeThreadId);

  useEffect(() => {
    if (!activeThread || !user) return;
    activeThread.messages.forEach(m => {
      if (m.receiverId === user.id && m.unread) {
        updateDoc(doc(db, 'messages', m.id), { unread: false }).catch(console.error);
      }
    });
  }, [activeThread, user]);

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replyText.trim() || !user || !activeThread) return;
    try {
      await addDoc(collection(db, 'messages'), {
        itemId: activeThread.itemId,
        senderId: user.id,
        receiverId: activeThread.otherUserId,
        content: replyText.trim(),
        createdAt: serverTimestamp(),
        unread: true
      });
      setReplyText('');
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'messages');
    }
  };

  if (!user) return null;

  const lenderReviews = reviewsReceived.filter(r => r.type === 'borrower_to_lender');
  const borrowerReviews = reviewsReceived.filter(r => r.type === 'lender_to_borrower');
  const avgLenderRating = lenderReviews.length > 0 ? lenderReviews.reduce((sum, r) => sum + r.rating, 0) / lenderReviews.length : user.lenderRating;
  const avgBorrowerRating = borrowerReviews.length > 0 ? borrowerReviews.reduce((sum, r) => sum + r.rating, 0) / borrowerReviews.length : user.borrowerRating;

  return (
    <div className="max-w-4xl mx-auto pt-4 sm:pt-8">
      <div className="bg-white rounded-3xl p-6 sm:p-10 shadow-sm border border-gray-100 flex flex-col sm:flex-row items-center sm:items-start gap-8 mb-8 relative">
        {!isEditingProfile && (
          <button 
            onClick={handleEditProfileStart}
            className="absolute top-6 right-6 sm:top-8 sm:right-8 p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-full transition-colors flex items-center gap-2"
            title="Edit Profile"
          >
            <Edit2 className="w-5 h-5" />
          </button>
        )}
        
        {isEditingProfile ? (
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-8 w-full">
            <div className="flex flex-col items-center gap-4">
               <img 
                 src={editPhotoURL || 'https://api.dicebear.com/7.x/avataaars/svg?seed=fallback'} 
                 alt="Preview"
                 className="w-24 h-24 rounded-full border-4 border-gray-50 shadow-md object-cover"
               />
               <label className="cursor-pointer bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 text-xs font-semibold py-2 px-4 rounded-lg transition-colors">
                 <span>Change Photo</span>
                 <input 
                   type="file" 
                   accept="image/*"
                   onChange={handleImageUpload} 
                   className="hidden"
                 />
               </label>
            </div>
            <div className="flex-1 w-full space-y-4">
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1 block">Full Name</label>
                <input 
                  type="text" 
                  value={editDisplayName} 
                  onChange={e => setEditDisplayName(e.target.value)} 
                  className="w-full px-4 py-2 border border-gray-200 rounded-xl outline-none focus:border-indigo-500 font-bold text-gray-900"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1 block">Phone Number</label>
                <input 
                  type="tel" 
                  value={editPhoneNumber} 
                  onChange={e => setEditPhoneNumber(e.target.value)} 
                  placeholder="+91 9876543210"
                  className="w-full px-4 py-2 border border-gray-200 rounded-xl outline-none focus:border-indigo-500 text-gray-900"
                />
              </div>
              
              <div className="flex gap-3 pt-2">
                <button 
                  onClick={handleSaveProfile}
                  className="flex-1 md:flex-none py-2 px-6 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition flex items-center justify-center gap-2"
                >
                  <Save className="w-4 h-4" /> Save Changes
                </button>
                <button 
                  onClick={() => setIsEditingProfile(false)}
                  className="py-2 px-4 text-gray-600 hover:bg-gray-100 rounded-xl transition font-semibold flex items-center gap-2"
                >
                  <X className="w-4 h-4" /> Cancel
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            <img 
              src={user.photoURL || 'https://api.dicebear.com/7.x/avataaars/svg?seed=fallback'} 
              alt={user.displayName}
              className="w-24 h-24 rounded-full border-4 border-gray-50 shadow-md object-cover"
            />
            <div className="flex-1 text-center sm:text-left">
              <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-1">{user.displayName}</h1>
              <p className="text-gray-500 text-sm mb-1">{user.email}</p>
              {user.phoneNumber && <p className="text-gray-500 text-sm mb-6">{user.phoneNumber}</p>}
              {!user.phoneNumber && <div className="h-6 mb-6"></div>}
              
              <div className="flex justify-center sm:justify-start gap-4 sm:gap-6 flex-wrap">
                <div className="bg-gray-50 rounded-2xl p-4 min-w-[130px] sm:min-w-[140px]">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Lender Rating</p>
                  <div className="flex items-center gap-2">
                    <Star className="w-5 h-5 text-yellow-400 fill-yellow-400" />
                    <span className="text-2xl font-bold text-gray-900">{avgLenderRating.toFixed(1)}</span>
                    <span className="text-xs text-gray-500 ml-1">({lenderReviews.length})</span>
                  </div>
                </div>
                <div className="bg-gray-50 rounded-2xl p-4 min-w-[130px] sm:min-w-[140px]">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Borrower Rating</p>
                  <div className="flex items-center gap-2">
                    <Star className="w-5 h-5 text-indigo-400 fill-indigo-400" />
                    <span className="text-2xl font-bold text-gray-900">{avgBorrowerRating.toFixed(1)}</span>
                    <span className="text-xs text-gray-500 ml-1">({borrowerReviews.length})</span>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="flex gap-4 sm:gap-6 border-b border-gray-200 mb-6 px-2 overflow-x-auto hide-scrollbar whitespace-nowrap">
        <button
          onClick={() => setActiveTab('lent')}
          className={`pb-4 px-2 text-sm font-bold border-b-2 transition-colors flex-shrink-0 ${
            activeTab === 'lent' ? 'border-yellow-400 text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Items I've Lent Out
        </button>
        <button
          onClick={() => setActiveTab('borrowed')}
          className={`pb-4 px-2 text-sm font-bold border-b-2 transition-colors flex-shrink-0 ${
            activeTab === 'borrowed' ? 'border-indigo-400 text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Items I've Borrowed
        </button>
        <button
          onClick={() => setActiveTab('reviews')}
          className={`pb-4 px-2 text-sm font-bold border-b-2 transition-colors flex-shrink-0 ${
            activeTab === 'reviews' ? 'border-green-400 text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          My Reviews
        </button>
        <button
          onClick={() => setActiveTab('messages')}
          className={`pb-4 px-2 text-sm font-bold border-b-2 transition-colors flex items-center gap-2 flex-shrink-0 ${
            activeTab === 'messages' ? 'border-blue-400 text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-700'
          }`}
        >
          Messages
          {threads.some(t => t.messages.some(m => m.receiverId === user.id && m.unread)) && (
            <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
          )}
        </button>
      </div>

      <div className="space-y-4">
        {activeTab === 'messages' ? (
          activeThreadId ? (
            <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden flex flex-col h-[600px] max-h-[70vh]">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-4 bg-gray-50 shrink-0">
                <button onClick={() => setActiveThreadId(null)} className="p-2 bg-white rounded-full text-gray-500 hover:text-gray-900 shadow-sm">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                </button>
                <div>
                  <h3 className="font-bold text-gray-900">Message Thread</h3>
                  {activeThread?.item && <p className="text-sm text-gray-500">Regarding: {activeThread.item.title}</p>}
                </div>
              </div>
              <div className="flex-1 overflow-y-auto p-6 space-y-4 bg-gray-50/50">
                {activeThread?.messages.map(msg => (
                  <div key={msg.id} className={`flex ${msg.senderId === user.id ? 'justify-end' : 'justify-start'}`}>
                    <div className={`px-4 py-3 rounded-2xl max-w-[85%] ${msg.senderId === user.id ? 'bg-indigo-600 text-white rounded-br-sm' : 'bg-white border border-gray-200 text-gray-800 rounded-bl-sm shadow-sm'}`}>
                      <p className="text-sm leading-relaxed">{msg.content}</p>
                    </div>
                  </div>
                ))}
              </div>
              <form onSubmit={handleSendReply} className="p-4 bg-white border-t border-gray-100 flex gap-2 shrink-0">
                <input 
                  type="text" 
                  value={replyText} 
                  onChange={e => setReplyText(e.target.value)} 
                  placeholder="Reply..." 
                  className="flex-1 px-4 py-3 border border-gray-200 rounded-xl focus:border-indigo-500 outline-none transition shadow-sm" 
                />
                <button type="submit" disabled={!replyText.trim()} className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 disabled:opacity-50 transition shadow-sm">Send</button>
              </form>
            </div>
          ) : (
            threads.length === 0 ? (
              <div className="text-center py-16 bg-white rounded-3xl border border-gray-100 flex flex-col items-center">
                <svg className="w-12 h-12 text-gray-300 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
                <p className="text-gray-500 font-medium">No messages yet.</p>
                <p className="text-sm text-gray-400 mt-1">When someone messages you, or you message them, it will appear here.</p>
              </div>
            ) : (
              <div className="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden divide-y divide-gray-100">
                {threads.map(t => {
                  const latestMsg = t.messages[t.messages.length - 1];
                  const unreadCount = t.messages.filter(m => m.receiverId === user.id && m.unread).length;
                  const unread = unreadCount > 0;
                  return (
                    <button 
                      key={t.threadId} 
                      onClick={() => setActiveThreadId(t.threadId)}
                      className={`w-full text-left p-4 hover:bg-gray-50 transition flex items-center justify-between group ${unread ? 'bg-indigo-50/30' : ''}`}
                    >
                      <div className="flex-1 pr-4 truncate">
                        <div className="flex items-center gap-2 mb-1">
                          <p className={`font-semibold text-sm ${unread ? 'text-gray-900' : 'text-gray-700'}`}>
                            {t.item ? t.item.title : 'Item: ' + t.itemId.slice(0,6)}
                          </p>
                          {unread && <span className="px-2 py-0.5 rounded-full bg-indigo-500 text-white text-xs font-bold">{unreadCount} New</span>}
                        </div>
                        <p className={`text-sm truncate ${unread ? 'font-medium text-gray-800' : 'text-gray-500'}`}>
                          {latestMsg.senderId === user.id ? 'You: ' : ''}{latestMsg.content}
                        </p>
                      </div>
                      <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-indigo-500 transition" />
                    </button>
                  );
                })}
              </div>
            )
          )
        ) : activeTab === 'reviews' ? (
          reviewsReceived.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-3xl border border-gray-100">
              <Star className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 font-medium">No reviews received yet.</p>
            </div>
          ) : (
            reviewsReceived.map(review => (
              <div key={review.id} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-indigo-600 uppercase tracking-wider">
                    {review.type === 'borrower_to_lender' ? 'Review as Lender' : 'Review as Borrower'}
                  </span>
                  <div className="flex gap-1">
                    {[1,2,3,4,5].map(star => (
                      <Star key={star} className={`w-4 h-4 ${star <= review.rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-200'}`} />
                    ))}
                  </div>
                </div>
                <p className="text-sm text-gray-800">{review.comment}</p>
              </div>
            ))
          )
        ) : (
          <div className="space-y-8 animate-fade-in">
            {activeTab === 'lent' && (
              <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm animate-fade-in">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">Your Registered Items (Listings)</h2>
                    <p className="text-sm text-gray-500 mt-1">Manage, activate, or pause your items in the marketplace.</p>
                  </div>
                  <span className="self-start px-3 py-1 bg-yellow-50 text-yellow-800 text-xs font-bold rounded-full border border-yellow-100">
                    {myOwnedItems.length} Registered
                  </span>
                </div>
                
                {myOwnedItems.length === 0 ? (
                  <div className="text-center py-8 border border-dashed border-gray-200 rounded-2xl flex flex-col items-center">
                    <Package className="w-8 h-8 text-gray-300 mb-2" />
                    <p className="text-sm text-gray-500 font-medium">No items registered yet.</p>
                    <p className="text-xs text-gray-400 mt-0.5">List an item in the Sell tab to see it here.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {myOwnedItems.map(item => (
                      <div key={item.id} className="border border-gray-150 rounded-2xl p-4 flex flex-col justify-between hover:border-yellow-200 hover:shadow-sm transition bg-slate-50/50">
                        <div className="flex gap-3">
                          <div className="w-16 h-16 bg-gray-100 rounded-xl overflow-hidden shrink-0">
                            {item.images?.[0] ? (
                              <img src={item.images[0]} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-gray-100">
                                <Package className="w-6 h-6 text-gray-300" />
                              </div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-bold text-gray-900 truncate text-sm sm:text-base">{item.title}</h3>
                            <p className="text-xs text-gray-500 font-mono mt-0.5">₹{item.price} / {item.priceType}</p>
                            <div className="mt-1.5 flex items-center gap-1.5">
                              <span className={`px-2.5 py-0.5 text-[10px] font-bold rounded-full uppercase tracking-wider ${
                                item.status === 'available' ? 'bg-green-100 text-green-800 border border-green-200' :
                                item.status === 'rented' ? 'bg-indigo-100 text-indigo-800 border border-indigo-200' :
                                'bg-gray-100 text-gray-700 border border-gray-200'
                              }`}>
                                {item.status}
                              </span>
                            </div>
                          </div>
                        </div>
                        
                        <div className="mt-4 pt-3 border-t border-gray-100/80 flex gap-2">
                          {item.status === 'available' ? (
                            <button
                              onClick={() => setItemToUnlist(item)}
                              className="flex-1 py-1.5 px-3 bg-red-50 text-red-600 hover:bg-red-100 font-semibold text-xs rounded-xl border border-red-100 transition"
                            >
                              Pause Listing (Unlist)
                            </button>
                          ) : item.status === 'unlisted' ? (
                            <button
                              onClick={() => handleRentAgain(item.id)}
                              className="flex-1 py-1.5 px-3 bg-indigo-50 text-indigo-600 hover:bg-indigo-100 font-semibold text-xs rounded-xl border border-indigo-100 transition"
                            >
                              Activate Listing
                            </button>
                          ) : (
                            <button
                              disabled
                              className="flex-1 py-1.5 px-3 bg-gray-50 text-gray-400 font-semibold text-xs rounded-xl border border-gray-100 cursor-not-allowed"
                            >
                              Currently Rented Out
                            </button>
                          )}
                          {item.status !== 'rented' && (
                            <>
                              <button onClick={() => handleEditItem(item)} className="p-1.5 bg-gray-50 text-gray-600 hover:bg-gray-100 font-semibold text-xs rounded-xl border border-gray-200 transition" title="Edit">
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button onClick={() => handleDeleteItem(item.id)} className="p-1.5 bg-gray-50 text-red-600 hover:bg-red-50 font-semibold text-xs rounded-xl border border-gray-200 hover:border-red-200 transition" title="Delete">
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-gray-100 shadow-sm">
              <h2 className="text-xl font-bold text-gray-900 mb-4">
                {activeTab === 'lent' ? 'Lending Requests & History' : 'Borrowing Requests & History'}
              </h2>
              {transactions.length === 0 ? (
                <div className="text-center py-12">
                  <Package className="w-10 h-10 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-500 font-medium text-sm">No requests or transfers recorded yet.</p>
                </div>
              ) : (
                transactions.map(tx => {
            const item = items[tx.itemId];
            if (!item) return <div key={tx.id} className="animate-pulse bg-gray-100 h-24 rounded-2xl"></div>;

            return (
              <div key={tx.id} className="bg-white rounded-2xl p-5 border border-gray-100 shadow-sm flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
                <div className="flex items-start gap-4">
                  <div className="w-16 h-16 bg-gray-100 rounded-xl flex-shrink-0 overflow-hidden">
                      {item.images?.[0] && <img src={item.images[0]} alt="" className="w-full h-full object-cover" />}
                  </div>
                  <div>
                    <h3 className="font-bold text-gray-900 text-lg">{item.title}</h3>
                    <p className={`text-sm font-bold mb-1 ${
                      (tx.status === 'rejected' || tx.status === 'cancelled') ? 'text-red-500' :
                      tx.status === 'pending' ? 'text-yellow-600' :
                      tx.status === 'returned' ? 'text-green-600' :
                      'text-indigo-600'
                    }`}>
                      Status: <span className="uppercase tracking-wider">{tx.status.replace('_', ' ')}</span>
                    </p>
                    <p className="text-xs text-gray-500 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      ₹{tx.price}
                    </p>
                    {tx.pickupLocation && (
                      <a 
                        href={tx.pickupLocation.startsWith('http') ? tx.pickupLocation : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(tx.pickupLocation)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-green-700 font-medium flex items-center gap-1 mt-2 bg-green-50 hover:bg-green-100 px-2 py-1 rounded inline-flex transition max-w-full overflow-hidden"
                      >
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">
                           {tx.pickupLocation.startsWith('http') ? 'View Location on Maps' : `Meeting at: ${tx.pickupLocation}`}
                        </span>
                      </a>
                    )}
                  </div>
                </div>
                
                <div className="w-full sm:w-auto">
                    {activeTab === 'lent' && tx.status === 'pending' && (
                        showLocationInput === tx.id ? (
                          <div className="w-full flex flex-col gap-2">
                            <div className="flex gap-2">
                               <input 
                                 value={locationValue} 
                                 onChange={e => setLocationValue(e.target.value)} 
                                 placeholder="Paste Google Maps Link or Specific Address" 
                                 className="flex-1 px-3 py-2 border border-gray-200 rounded-xl outline-none focus:border-yellow-400 text-sm"
                               />
                               <button onClick={() => handleApproveTransaction(tx.id, item.id)} disabled={!locationValue.trim()} className="py-2 px-4 bg-slate-900 text-white rounded-xl text-sm font-medium hover:bg-slate-800 disabled:opacity-50 transition">
                                 Confirm
                               </button>
                               <button onClick={() => setShowLocationInput(null)} className="py-2 px-3 bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-xl text-sm font-medium transition">
                                 Cancel
                               </button>
                            </div>
                            <div className="mt-2">
                                <LocationMap locationName={locationValue} />
                            </div>
                          </div>
                        ) : (
                          <button onClick={() => setSelectedReviewTx(tx)} className="w-full py-2 px-4 bg-slate-900 text-white font-medium rounded-xl text-sm hover:bg-slate-800 transition flex items-center justify-center gap-2">
                              <Star className="w-4 h-4" /> Review Request
                          </button>
                        )
                    )}
                    {activeTab === 'borrowed' && tx.status === 'handover_pending' && (
                        <div className="w-full space-y-3">
                          {tx.pickupLocation && (
                            <LocationMap locationName={tx.pickupLocation} />
                          )}
                          
                          {handoverTxId === tx.id ? (
                            <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3 mt-2">
                               <p className="text-sm font-medium text-gray-800">Please verify lender claims before confirming.</p>
                               <label className="flex items-start gap-2 text-sm text-gray-700 cursor-pointer">
                                 <input 
                                   type="checkbox" 
                                   className="mt-0.5 rounded text-green-600 outline-none focus:ring-green-500" 
                                   checked={claimsChecked} 
                                   onChange={e => setClaimsChecked(e.target.checked)} 
                                 />
                                 <span>I confirm the item matches the lender's condition and expectations.</span>
                               </label>
                               <div className="flex gap-2 pt-2">
                                  <button onClick={() => { handleConfirmHandover(tx); setHandoverTxId(null); setClaimsChecked(false); }} disabled={!claimsChecked} className="flex-1 py-2 px-3 bg-green-600 text-white rounded-lg font-medium text-sm hover:bg-green-700 disabled:opacity-50 transition">Confirm</button>
                                  <button onClick={() => { setHandoverTxId(null); setClaimsChecked(false); }} className="px-3 py-2 bg-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-300 transition">Cancel</button>
                               </div>
                            </div>
                          ) : (
                            <button onClick={() => { setHandoverTxId(tx.id); setClaimsChecked(false); }} className="w-full py-2 px-4 bg-green-600 text-white font-medium rounded-xl text-sm hover:bg-green-700 transition flex justify-center items-center gap-2 mt-2">
                              <CheckCircle2 className="w-4 h-4" /> Verify & Handover
                            </button>
                          )}
                        </div>
                    )}
                    {activeTab === 'borrowed' && tx.status === 'pending' && (
                        <div className="w-full mt-3">
                            <button 
                              onClick={() => handleCancelRequest(tx)} 
                              className="w-full py-2 px-4 bg-red-50 text-red-600 font-medium rounded-xl text-sm hover:bg-red-100 transition flex justify-center items-center gap-2"
                            >
                              <X className="w-4 h-4" /> Cancel Request
                            </button>
                        </div>
                    )}
                    {(tx.status === 'active' || tx.status === 'returned') && activeTab === 'borrowed' && (
                        <div className="w-full mt-3">
                           {tx.status === 'active' && (
                             <p className="text-xs text-indigo-600 font-semibold mb-2 bg-indigo-50 px-2 py-1 rounded inline-block">Currently Enjoying Item</p>
                           )}
                           
                           {reviewsReceivedMap[tx.id] && (
                             <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 mb-2">
                               <p className="text-xs font-semibold text-indigo-700 uppercase tracking-wider mb-1">Lender's Feedback</p>
                               <div className="flex gap-1 mb-2">
                                 {[1,2,3,4,5].map(star => (
                                   <Star key={`lender-star-${star}`} className={`w-4 h-4 ${star <= reviewsReceivedMap[tx.id].rating ? 'text-yellow-400 fill-yellow-400' : 'text-indigo-200'}`} />
                                 ))}
                               </div>
                               <p className="text-sm text-indigo-900">{reviewsReceivedMap[tx.id].comment}</p>
                             </div>
                           )}

                           {reviewsGiven[tx.id] ? (
                             <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-2">
                               <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Your Review</p>
                               <div className="flex gap-1 mb-2">
                                 {[1,2,3,4,5].map(star => (
                                   <Star key={`star-${star}`} className={`w-4 h-4 ${star <= reviewsGiven[tx.id].rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'}`} />
                                 ))}
                               </div>
                               <p className="text-sm text-gray-800">{reviewsGiven[tx.id].comment}</p>
                             </div>
                           ) : borrowerReviewTxId === tx.id ? (
                             <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3 mt-2">
                               <p className="text-sm font-medium text-gray-800">Review Item & Lender</p>
                               <div className="flex gap-1">
                                  {[1,2,3,4,5].map(star => (
                                     <button key={`star-input-${star}`} onClick={() => setBorrowerRating(star)}>
                                       <Star className={`w-5 h-5 ${star <= borrowerRating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'}`} />
                                     </button>
                                  ))}
                               </div>
                               <textarea 
                                 value={borrowerFeedback} 
                                 onChange={e => setBorrowerFeedback(e.target.value)} 
                                 placeholder="How was the item and lender?" 
                                 className="w-full px-3 py-2 border border-gray-200 rounded-xl outline-none focus:border-indigo-400 text-sm resize-none"
                               />
                               <div className="flex gap-2 pt-2">
                                  <button onClick={() => handleBorrowerReviewSubmit(tx)} disabled={!borrowerFeedback.trim()} className="flex-1 py-2 px-3 bg-indigo-600 text-white rounded-lg font-medium text-sm hover:bg-indigo-700 disabled:opacity-50 transition">Submit Review</button>
                                  <button onClick={() => { setBorrowerReviewTxId(null); setBorrowerRating(5); setBorrowerFeedback(""); }} className="px-3 py-2 bg-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-300 transition">Cancel</button>
                               </div>
                             </div>
                           ) : (
                             <button onClick={() => setBorrowerReviewTxId(tx.id)} className="w-full py-2 px-4 bg-indigo-50 text-indigo-700 font-medium rounded-xl text-sm hover:bg-indigo-100 transition">
                                Leave a Review
                             </button>
                           )}
                        </div>
                    )}
                    {tx.status === 'active' && activeTab === 'lent' && (
                        returnTxId === tx.id ? (
                          <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 space-y-3 mt-2">
                             <p className="text-sm font-medium text-gray-800">Review Borrower & Return</p>
                             <div className="flex gap-1">
                                {[1,2,3,4,5].map(star => (
                                   <button key={star} onClick={() => setReturnRating(star)}>
                                     <Star className={`w-5 h-5 ${star <= returnRating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'}`} />
                                   </button>
                                ))}
                             </div>
                             <textarea 
                               value={returnFeedback} 
                               onChange={e => setReturnFeedback(e.target.value)} 
                               placeholder="Condition notes on return..." 
                               className="w-full px-3 py-2 border border-gray-200 rounded-xl outline-none focus:border-yellow-400 text-sm resize-none"
                             />
                             <div className="flex gap-2 pt-2">
                                <button onClick={() => handleReturnSubmit(tx)} disabled={!returnFeedback.trim()} className="flex-1 py-2 px-3 bg-yellow-400 text-slate-900 rounded-lg font-medium text-sm hover:bg-yellow-500 disabled:opacity-50 transition">Submit Return</button>
                                <button onClick={() => { setReturnTxId(null); setReturnRating(5); setReturnFeedback(""); }} className="px-3 py-2 bg-gray-200 text-gray-700 rounded-lg text-sm font-medium hover:bg-gray-300 transition">Cancel</button>
                             </div>
                          </div>
                        ) : (
                          <button onClick={() => setReturnTxId(tx.id)} className="w-full py-2 px-4 bg-yellow-400 text-slate-900 font-bold rounded-xl text-sm hover:bg-yellow-500 transition">
                             Mark as Returned
                          </button>
                        )
                    )}
                    {tx.status === 'returned' && activeTab === 'lent' && (
                        <div className="w-full mt-2">
                           {reviewsReceivedMap[tx.id] && (
                             <div className="bg-green-50 border border-green-100 rounded-xl p-4 mb-2">
                               <p className="text-xs font-semibold text-green-700 uppercase tracking-wider mb-1">Borrower's Review</p>
                               <div className="flex gap-1 mb-2">
                                 {[1,2,3,4,5].map(star => (
                                   <Star key={`borrower-star-${star}`} className={`w-4 h-4 ${star <= reviewsReceivedMap[tx.id].rating ? 'text-yellow-400 fill-yellow-400' : 'text-green-200'}`} />
                                 ))}
                               </div>
                               <p className="text-sm text-green-900">{reviewsReceivedMap[tx.id].comment}</p>
                             </div>
                           )}
                           
                           {reviewsGiven[tx.id] && (
                             <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-2">
                               <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">Your Return Feedback</p>
                               <div className="flex gap-1 mb-2">
                                 {[1,2,3,4,5].map(star => (
                                   <Star key={star} className={`w-4 h-4 ${star <= reviewsGiven[tx.id].rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'}`} />
                                 ))}
                               </div>
                               <p className="text-sm text-gray-800">{reviewsGiven[tx.id].comment}</p>
                             </div>
                           )}
                           
                           {transactions.find(t => t.itemId === item.id)?.id === tx.id && (
                             <>
                               {item.status !== 'available' && (
                                 <button onClick={() => handleRentAgain(item.id)} className="w-full py-2 px-4 bg-indigo-600 text-white font-bold rounded-xl text-sm hover:bg-indigo-700 transition">
                                    Rent it out again
                                 </button>
                               )}
                               {item.status === 'available' && (
                                 <button onClick={() => setItemToUnlist(item)} className="w-full py-2 px-4 bg-red-50 text-red-600 font-bold rounded-xl text-sm border border-red-200 hover:bg-red-100 transition mt-2">
                                    Stop Renting (Unlist)
                                 </button>
                               )}
                             </>
                           )}
                        </div>
                    )}
                </div>
              </div>
            );
          })
        )}
            </div>
          </div>
        )}
      </div>

      {itemToUnlist && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/40 backdrop-blur-sm transition-all animate-fade-in">
          <div className="bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-xl overflow-hidden flex flex-col border border-gray-100 max-h-[90vh] sm:max-h-full">
            <div className="p-6 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-red-50 text-red-600 rounded-xl">
                  <AlertTriangle className="w-5 h-5 animate-pulse" />
                </div>
                <h3 className="font-bold text-gray-900 text-lg">Pause Listing?</h3>
              </div>
              <button 
                onClick={() => setItemToUnlist(null)}
                className="p-1.5 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-gray-600 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6">
              <p className="text-gray-600 text-sm leading-relaxed mb-4">
                Are you sure you want to pause/unlist <strong className="text-gray-900">"{itemToUnlist.title}"</strong>? 
              </p>
              <div className="bg-red-50 rounded-2xl p-4 border border-red-100/50 flex gap-3 text-red-800 text-xs leading-relaxed mb-6">
                <p>
                  This item will not be visible for renting in the marketplace, but your active handovers and past history will remain unaffected.
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setItemToUnlist(null)}
                  className="flex-1 py-3 px-4 border border-gray-200 text-gray-700 font-semibold rounded-xl hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const itemId = itemToUnlist.id;
                    setItemToUnlist(null);
                    await handleUnlist(itemId);
                  }}
                  className="flex-1 py-3 px-4 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-xl transition shadow-md shadow-red-600/10"
                >
                  Yes, Pause Listing
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {editingItem && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/40 backdrop-blur-sm transition-all">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl relative flex flex-col h-[90vh] sm:h-auto sm:max-h-[90vh]">
            <div className="p-4 sm:p-6 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">Edit Listing</h2>
              <button 
                onClick={() => setEditingItem(null)}
                className="p-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-full transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1 bg-gray-50/50 space-y-4">
               <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-2">Description</label>
                  <textarea 
                    value={editFormData.description}
                    onChange={e => setEditFormData(prev => ({...prev, description: e.target.value}))}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-indigo-500 text-sm shadow-sm"
                    rows={3}
                    disabled={isValidatingEditDesc}
                  />
                  {editDescError && (
                    <div className="mt-2 text-red-600 text-xs font-medium bg-red-50 p-2 rounded border border-red-200">
                      {editDescError}
                    </div>
                  )}
                  {isValidatingEditDesc && (
                    <div className="mt-2 flex items-center gap-2 text-yellow-600 text-xs font-medium">
                      <Loader2 className="w-3 h-3 animate-spin"/> Validating description with AI...
                    </div>
                  )}
               </div>
               
               <div className="flex gap-4">
                  <div className="flex-1">
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-2">Price (₹)</label>
                    <input 
                      type="number"
                      min="0"
                      value={editFormData.price}
                      onChange={e => {
                        const val = e.target.value;
                        setEditFormData(prev => ({...prev, price: Number(val) < 0 ? '0' : val}))
                      }}
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-indigo-500 text-sm shadow-sm"
                    />
                  </div>
                  <div className="flex-1">
                    <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-2">Per</label>
                    <select 
                      value={editFormData.priceType}
                      onChange={e => setEditFormData(prev => ({...prev, priceType: e.target.value as 'hour' | 'day'}))}
                      className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-indigo-500 text-sm shadow-sm outline-none"
                    >
                      <option value="hour">Hour</option>
                      <option value="day">Day</option>
                    </select>
                  </div>
               </div>

               <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-2">Handling Expectations</label>
                  <textarea 
                    value={editFormData.expectations}
                    onChange={e => setEditFormData(prev => ({...prev, expectations: e.target.value}))}
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-indigo-500 text-sm shadow-sm"
                    rows={2}
                  />
               </div>
               
               <div>
                  <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-2">Update Image</label>
                  
                  {isValidatingEditImage ? (
                    <div className="border border-yellow-200 bg-yellow-50/30 rounded-xl p-4 flex flex-col items-center justify-center text-gray-500 animate-pulse">
                      <Loader2 className="w-6 h-6 animate-spin text-yellow-500 mb-2" />
                      <p className="font-semibold text-gray-800 text-xs flex items-center gap-1.5 px-3 py-1 bg-white rounded-full border border-yellow-100">
                        <Sparkles className="w-3 h-3 text-yellow-500 animate-bounce" /> Gemini AI Checking Image...
                      </p>
                    </div>
                  ) : (
                    <label className="border border-dashed border-gray-300 rounded-xl p-4 flex items-center gap-4 text-gray-400 bg-gray-50 hover:bg-gray-100 transition cursor-pointer">
                      <div className="p-2 bg-white rounded-full shadow-sm"><Camera className="w-5 h-5 text-gray-400" /></div>
                      <div>
                         <p className="font-medium text-gray-700 text-sm">Upload new photo</p>
                         <p className="text-xs mt-0.5">from gallery</p>
                      </div>
                      <input type="file" accept="image/*" className="hidden" onChange={handleEditImageUpload} />
                    </label>
                  )}

                  {editImageError && (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-3 mt-3 text-red-800 text-xs leading-relaxed">
                      {editImageError}
                    </div>
                  )}

                  {editFormData.images[0] && !isValidatingEditImage && !editImageError && (
                     <div className="mt-3 w-24 h-24 bg-gray-100 rounded-xl overflow-hidden border border-gray-200 relative">
                        <img src={editFormData.images[0]} alt="Preview" className="w-full h-full object-cover" />
                     </div>
                  )}
               </div>
            </div>
            
            <div className="border-t border-gray-100 p-6 bg-white shrink-0 flex gap-3">
              <button 
                onClick={() => setEditingItem(null)}
                className="flex-1 py-3 px-4 bg-gray-100 text-gray-700 font-bold rounded-xl hover:bg-gray-200 transition"
                disabled={isValidatingEditDesc || isValidatingEditImage}
              >
                Cancel
              </button>
              <button 
                onClick={handleUpdateItem}
                disabled={!editFormData.description || !editFormData.price || isValidatingEditDesc || isValidatingEditImage || !!editImageError || !!editDescError}
                className="flex-[2] py-3 px-4 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition shadow-md shadow-indigo-600/20 flex flex-center justify-center items-center"
              >
                {isValidatingEditDesc || isValidatingEditImage ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedReviewTx && borrowerProfile && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/40 backdrop-blur-sm transition-all">
          <div className="bg-white rounded-t-3xl sm:rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl relative flex flex-col h-[90vh] sm:h-auto sm:max-h-[90vh]">
            <div className="p-4 sm:p-6 border-b border-gray-100 flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900">Review Request</h2>
              <button 
                onClick={() => setSelectedReviewTx(null)}
                className="p-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-full transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1 bg-gray-50/50">
              <div className="flex flex-col items-center mb-6">
                 <img 
                   src={borrowerProfile.photoURL || 'https://api.dicebear.com/7.x/avataaars/svg?seed=fallback'} 
                   alt={borrowerProfile.displayName}
                   className="w-20 h-20 rounded-full object-cover border-4 border-white shadow-sm mb-3"
                 />
                 <h3 className="text-lg font-bold text-gray-900">{borrowerProfile.displayName}</h3>
                 <p className="text-sm text-gray-500 mb-3 text-center px-4">wants to borrow your item.</p>
                 
                 <div className="flex items-center gap-1.5 bg-yellow-50 px-4 py-2 rounded-full border border-yellow-100">
                    <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                    <span className="font-bold text-yellow-900">
                      {borrowerProfileReviews.length > 0 ? (borrowerProfileReviews.reduce((sum, r) => sum + r.rating, 0) / borrowerProfileReviews.length).toFixed(1) : (borrowerProfile.borrowerRating > 0 ? borrowerProfile.borrowerRating.toFixed(1) : 'New Borrower')}
                    </span>
                    <span className="text-xs text-yellow-700 font-medium ml-1">({borrowerProfileReviews.length} reviews)</span>
                 </div>
              </div>
              
              <div className="space-y-3">
                <h4 className="font-semibold text-gray-900 text-sm px-1">Borrower Reviews</h4>
                {borrowerProfileReviews.length === 0 ? (
                  <p className="text-sm text-gray-500 text-center py-4 bg-white rounded-xl border border-gray-100">No reviews yet.</p>
                ) : (
                  borrowerProfileReviews.map(review => (
                    <div key={review.id} className="bg-white rounded-xl p-4 border border-gray-100 shadow-sm">
                      <div className="flex justify-between items-start mb-2">
                         <div className="flex gap-1">
                           {[1,2,3,4,5].map(star => (
                             <Star key={star} className={`w-3.5 h-3.5 ${star <= review.rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-200'}`} />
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
            
            <div className="border-t border-gray-100 p-6 bg-white shrink-0">
               <div className="mb-4 space-y-3">
                 <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider block mb-2">Meeting Location</label>
                 <input 
                   type="text"
                   value={locationValue} 
                   onChange={e => setLocationValue(e.target.value)} 
                   placeholder="E.g., Central Library, MG Road OR Paste Google Maps Link" 
                   className="w-full px-4 py-3 border border-gray-200 rounded-xl outline-none focus:border-indigo-500 text-sm shadow-sm"
                 />
                 <LocationMap locationName={locationValue} />
               </div>
               <div className="flex gap-3">
                 <button 
                   onClick={() => handleRejectTransaction(selectedReviewTx)}
                   className="flex-1 py-3 px-4 bg-red-50 text-red-600 font-bold rounded-xl hover:bg-red-100 transition"
                 >
                   Decline
                 </button>
                 <button 
                   onClick={() => handleApproveTransaction(selectedReviewTx.id, selectedReviewTx.itemId)}
                   disabled={!locationValue.trim()}
                   className="flex-[2] py-3 px-4 bg-indigo-600 text-white font-bold rounded-xl hover:bg-indigo-700 disabled:opacity-50 transition shadow-md shadow-indigo-600/20"
                 >
                   Approve Request
                 </button>
               </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


