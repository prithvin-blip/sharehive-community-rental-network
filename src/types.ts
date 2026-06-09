export interface User {
  id: string;
  displayName: string;
  photoURL: string;
  lenderRating: number;
  borrowerRating: number;
  email: string;
  phoneNumber?: string;
}

export interface Item {
  id: string;
  title: string;
  category: string;
  images: string[];
  description: string;
  price: number;
  priceType: 'hour' | 'day';
  originalPrice?: number;
  marketPrice?: number;
  condition?: string;
  expectations: string;
  ownerId: string;
  status: 'available' | 'rented' | 'unlisted';
  createdAt: number;
}

export interface BroadcastRequest {
  id: string;
  title: string;
  requesterId: string;
  createdAt: number;
  status: 'open' | 'fulfilled';
}

export interface Transaction {
  id: string;
  itemId: string;
  borrowerId: string;
  lenderId: string;
  status: 'pending' | 'approved' | 'handover_pending' | 'active' | 'returned' | 'rejected' | 'cancelled';
  price: number;
  pickupLocation?: string;
  lenderClaimsConfirmed?: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Message {
  id: string;
  itemId: string;
  senderId: string;
  receiverId: string;
  content: string;
  createdAt: any;
  unread: boolean;
}
