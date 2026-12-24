import { test, before, beforeEach, after } from 'node:test';
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertFails as no, assertSucceeds as yes } from '@firebase/rules-unit-testing';
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where, writeBatch, Bytes } from 'firebase/firestore';

let env;
const office = { ownerUid: 'boss', name: 'Office', phone: '1', whatsapp: '1', address: 'x', commissionPct: 2 };
const listing = (o = {}) => ({ ownerUid: 'sel', title: 'Plot', type: 'Land', price: 3000000, area: 1200, areaUnit: 'sq ft',
  locality: 'Kamalanagar I', description: '', docType: 'LSC', road: true, water: true, power: true, status: 'pending',
  verified: false, commissionPct: 2, thumb: null, photoCount: 0, createdAt: 1, updatedAt: 1, note: '', ...o });
const contact = { ownerName: 'S', ownerPhone: '9876543210', docNumber: '', directions: '' };
const deal = (o = {}) => ({ listingId: 'live', listingTitle: 'Plot', askPrice: 3000000, buyerUid: 'buy', sellerUid: 'sel',
  status: 'open', offer: 0, lastText: 'hi', lastAt: 1, lastBy: 'buy', createdAt: 1, finalPrice: 0, commission: 0,
  commissionPaid: false, commissionPct: 2, ...o });
const as = u => (u ? env.authenticatedContext(u) : env.unauthenticatedContext()).firestore();
const seed = f => env.withSecurityRulesDisabled(c => f(c.firestore()));

before(async () => { env = await initializeTestEnvironment({ projectId: 'demo-kamala', firestore: { rules: readFileSync('firestore.rules', 'utf8') } }); });
after(() => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await seed(async db => {
    await setDoc(doc(db, 'config/office'), office);
    for (const u of ['boss', 'sel', 'buy', 'eve']) await setDoc(doc(db, 'users', u), { name: u, phone: '9876543210' });
    await setDoc(doc(db, 'listings/live'), listing({ status: 'live' }));
    await setDoc(doc(db, 'listings/live/private/contact'), contact);
    await setDoc(doc(db, 'listings/live/photos/0'), { data: Bytes.fromUint8Array(new Uint8Array(3)) });
    await setDoc(doc(db, 'listings/pend'), listing());
    await setDoc(doc(db, 'listings/pend/photos/0'), { data: Bytes.fromUint8Array(new Uint8Array(3)) });
    await setDoc(doc(db, 'deals/live_buy'), deal());
  });
});

test('office can be claimed once only', async () => {
  await no(setDoc(doc(as('eve'), 'config/office'), { ...office, ownerUid: 'eve' }));
  await no(updateDoc(doc(as('boss'), 'config/office'), { ownerUid: 'eve' }));
  await yes(updateDoc(doc(as('boss'), 'config/office'), { commissionPct: 1.5 }));
  await seed(db => deleteDoc(doc(db, 'config/office')));
  await no(setDoc(doc(as(null), 'config/office'), office));
  await no(setDoc(doc(as('eve'), 'config/office'), office));
  await yes(setDoc(doc(as('eve'), 'config/office'), { ...office, ownerUid: 'eve' }));
});

test('phone numbers stay private', async () => {
  for (const u of [null, 'eve', 'buy']) {
    await no(getDoc(doc(as(u), 'listings/live/private/contact')));
    await no(getDoc(doc(as(u), 'users/sel')));
  }
  await no(getDoc(doc(as('sel'), 'users/buy')));
  await yes(getDoc(doc(as('boss'), 'listings/live/private/contact')));
  await yes(getDoc(doc(as('boss'), 'users/sel')));
  await yes(getDoc(doc(as('sel'), 'listings/live/private/contact')));
  await no(getDocs(collection(as('eve'), 'users')));
});

test('public sees approved listings only', async () => {
  await yes(getDocs(query(collection(as(null), 'listings'), where('status', 'in', ['live', 'reserved', 'sold']))));
  await no(getDocs(collection(as(null), 'listings')));
  await no(getDoc(doc(as('eve'), 'listings/pend')));
  await no(getDoc(doc(as('eve'), 'listings/pend/photos/0')));
  await yes(getDoc(doc(as(null), 'listings/live/photos/0')));
  await yes(getDocs(query(collection(as('sel'), 'listings'), where('ownerUid', '==', 'sel'))));
  await yes(getDocs(collection(as('boss'), 'listings')));
});

test('seller submits listing with photos and contact in one batch', async () => {
  const db = as('sel'); const b = writeBatch(db);
  b.set(doc(db, 'listings/new'), listing({ photoCount: 5 }));
  for (let i = 0; i < 5; i++) b.set(doc(db, `listings/new/photos/${i}`), { data: Bytes.fromUint8Array(new Uint8Array(200000)) });
  b.set(doc(db, 'listings/new/private/contact'), contact);
  await yes(b.commit());
});

test('seller cannot self-approve, dodge commission or post a phone number', async () => {
  const db = as('sel'); const d = doc(db, 'listings/x');
  await no(setDoc(d, listing({ status: 'live' })));
  await no(setDoc(d, listing({ verified: true })));
  await no(setDoc(d, listing({ commissionPct: 0 })));
  await no(setDoc(d, listing({ ownerUid: 'eve' })));
  await no(setDoc(d, listing({ description: 'call\n9876543210' })));
  await no(updateDoc(doc(db, 'listings/pend'), { status: 'live' }));
  await no(updateDoc(doc(db, 'listings/live'), { price: 1 }));
  await no(updateDoc(doc(as('eve'), 'listings/live'), { status: 'withdrawn' }));
  await yes(updateDoc(doc(db, 'listings/live'), { price: 100, status: 'pending' }));
  await yes(updateDoc(doc(db, 'listings/pend'), { status: 'withdrawn' }));
});

test('live photos cannot be swapped without re-approval', async () => {
  const p = { data: Bytes.fromUint8Array(new Uint8Array(3)) };
  await no(setDoc(doc(as('sel'), 'listings/live/photos/0'), p));
  await no(setDoc(doc(as('eve'), 'listings/pend/photos/0'), p));
  await no(setDoc(doc(as('sel'), 'listings/pend/photos/9'), p));
  await no(setDoc(doc(as('sel'), 'listings/pend/photos/1'), { data: Bytes.fromUint8Array(new Uint8Array(400001)) }));
});

test('office approves and seller cannot touch reserved listing', async () => {
  await yes(updateDoc(doc(as('boss'), 'listings/pend'), { status: 'live', verified: true }));
  await yes(updateDoc(doc(as('boss'), 'listings/live'), { status: 'reserved' }));
  await no(updateDoc(doc(as('sel'), 'listings/live'), { status: 'withdrawn' }));
});

test('opening an enquiry', async () => {
  const mk = async (u, o, id = 'live_' + u) => {
    const db = as(u); const b = writeBatch(db);
    b.set(doc(db, 'deals', id), deal({ buyerUid: u, lastBy: u, ...o }));
    b.set(doc(db, 'deals', id, 'messages/a'), { fromUid: u, role: 'buyer', text: 'hi', at: 1 });
    return b.commit();
  };
  await yes(mk('eve', {}));
  await no(mk('sel', {}));
  await no(mk('boss', { sellerUid: 'eve' }));
  await no(mk('boss', { listingId: 'pend' }, 'pend_boss'));
  await no(mk('boss', { commission: 5 }));
});

test('deal privacy and control', async () => {
  await no(getDoc(doc(as('eve'), 'deals/live_buy')));
  await no(getDocs(collection(as('buy'), 'deals')));
  await yes(getDocs(query(collection(as('buy'), 'deals'), where('buyerUid', '==', 'buy'))));
  await yes(getDocs(query(collection(as('sel'), 'deals'), where('sellerUid', '==', 'sel'))));
  await yes(getDocs(collection(as('boss'), 'deals')));
  await no(updateDoc(doc(as('sel'), 'deals/live_buy'), { status: 'closed' }));
  await no(updateDoc(doc(as('sel'), 'deals/live_buy'), { offer: 5, lastBy: 'sel' }));
  await yes(updateDoc(doc(as('buy'), 'deals/live_buy'), { offer: 2800000, lastBy: 'buy', lastText: 'offer' }));
  await yes(updateDoc(doc(as('boss'), 'deals/live_buy'), { status: 'closed', finalPrice: 2900000, commission: 58000 }));
  await no(updateDoc(doc(as('buy'), 'deals/live_buy'), { offer: 1, lastBy: 'buy' }));
});

test('messages', async () => {
  const say = (u, role, text = 'ok', from = u) => setDoc(doc(collection(as(u), 'deals/live_buy/messages')), { fromUid: from, role, text, at: 1 });
  await yes(say('buy', 'buyer')); await yes(say('sel', 'seller')); await yes(say('boss', 'office', 'call 9876543210'));
  await no(say('buy', 'office')); await no(say('buy', 'seller')); await no(say('eve', 'buyer'));
  await no(say('buy', 'buyer', 'x', 'sel')); await no(say('buy', 'buyer', 'my no\n9876543210'));
  await no(getDocs(collection(as('eve'), 'deals/live_buy/messages')));
  await yes(getDocs(collection(as('sel'), 'deals/live_buy/messages')));
});
